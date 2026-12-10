using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VoteService.Clients;
using VoteService.Data;
using VoteService.DTOs;
using VoteService.Models;

namespace VoteService.Controllers;

[ApiController]
[Route("api/[controller]")]
public class VotesController : ControllerBase
{
    /// <summary>Header Gateway gắn sau khi kiểm tra JWT (claim "sub").</summary>
    public const string UserIdHeader = "X-User-Id";

    private readonly VoteDbContext _db;
    private readonly IPollServiceClient _pollClient;

    public VotesController(VoteDbContext db, IPollServiceClient pollClient)
    {
        _db = db;
        _pollClient = pollClient;
    }

    [HttpPost]
    public async Task<IActionResult> CastVote([FromBody] CastVoteRequest request, CancellationToken cancellationToken = default)
    {
        // 1. Xác định người vote
        var voterId = Request.Headers[UserIdHeader].ToString().Trim();
        if (string.IsNullOrEmpty(voterId))
            return Unauthorized(new { message = "Bạn cần đăng nhập để bình chọn." });

        // 2. Kiểm tra dữ liệu gửi lên
        if (request.SurveyId <= 0)
            return BadRequest(new { message = "SurveyId không hợp lệ." });

        var selectedIds = new HashSet<int>();
        if (request.OptionId is > 0)
            selectedIds.Add(request.OptionId.Value);

        if (request.OptionIds is not null)
        {
            foreach (var id in request.OptionIds.Where(id => id > 0))
                selectedIds.Add(id);
        }

        if (selectedIds.Count == 0)
            return BadRequest(new { message = "Vui lòng chọn ít nhất 1 đáp án." });

        // 3. Hỏi PollService về survey
        PollSurveyDto? survey;
        try
        {
            survey = await _pollClient.GetSurveyAsync(request.SurveyId, cancellationToken);
        }
        catch (PollServiceUnavailableException)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable,
                new { message = "Dịch vụ khảo sát tạm thời không khả dụng, vui lòng thử lại sau." });
        }

        if (survey is null)
            return NotFound(new { message = $"Không tìm thấy khảo sát #{request.SurveyId}." });

        if (!string.Equals(survey.Status, "Open", StringComparison.OrdinalIgnoreCase))
            return BadRequest(new { message = "Khảo sát đã đóng, không thể bình chọn." });

        var now = DateTime.UtcNow;
        if (survey.ExpiresAt is { } expiresAt && ToUtc(expiresAt) <= now)
            return BadRequest(new { message = "Khảo sát đã hết hạn, không thể bình chọn." });

        if (!survey.AllowMultipleChoice && selectedIds.Count > 1)
            return BadRequest(new { message = "Khảo sát này chỉ cho phép chọn 1 đáp án." });

        var validOptionIds = (survey.Options ?? new List<PollOptionDto>()).Select(o => o.Id).ToHashSet();
        var invalidIds = selectedIds.Where(id => !validOptionIds.Contains(id)).ToList();
        if (invalidIds.Count > 0)
            return BadRequest(new
            {
                message = "Đáp án không thuộc khảo sát này.",
                invalidOptionIds = invalidIds
            });

        // 4. Chặn vote trùng: mỗi người chỉ vote 1 lần cho mỗi survey
        var alreadyVoted = await _db.Votes
            .AnyAsync(v => v.SurveyId == request.SurveyId && v.VoterId == voterId, cancellationToken);
        if (alreadyVoted)
            return Conflict(new { message = "Bạn đã bình chọn khảo sát này rồi." });

        // 5. Lưu
        var voterName = string.IsNullOrWhiteSpace(request.VoterName) ? null : request.VoterName.Trim();
        var votes = selectedIds.Select(optionId => new Vote
        {
            SurveyId = request.SurveyId,
            OptionId = optionId,
            VoterId = voterId,
            VoterName = voterName,
            SubmittedAt = now
        }).ToList();

        _db.Votes.AddRange(votes);
        try
        {
            await _db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException)
        {
            // Hai request cùng lúc của một người: unique index (SurveyId, VoterId, OptionId) chặn lại
            return Conflict(new { message = "Bạn đã bình chọn khảo sát này rồi." });
        }

        return Created($"/api/votes/results/{request.SurveyId}", new
        {
            message = "Bình chọn thành công!",
            surveyId = request.SurveyId,
            recordedOptions = selectedIds.ToList()
        });
    }

    [HttpGet("results/{surveyId:int}")]
    public async Task<ActionResult<SurveyResultsResponse>> GetResults(int surveyId)
    {
        var votes = await _db.Votes
            .Where(v => v.SurveyId == surveyId)
            .ToListAsync();

        var totalVotes = votes.Count;
        var totalVoters = votes.Select(v => v.VoterId).Distinct().Count();

        var grouped = votes
            .GroupBy(v => v.OptionId)
            .Select(g => new OptionVoteCount(
                OptionId: g.Key,
                Count: g.Count(),
                Percent: totalVotes == 0 ? 0 : Math.Round((double)g.Count() * 100 / totalVotes, 1)
            ))
            .OrderByDescending(r => r.Count)
            .ToList();

        return Ok(new SurveyResultsResponse(surveyId, totalVotes, totalVoters, grouped));
    }


    [HttpGet("survey/{surveyId:int}/voters")]
    public async Task<ActionResult<List<SurveyVoterResponse>>> GetVoters(int surveyId, CancellationToken cancellationToken = default)
    {
        // 1. Ai đang hỏi?
        var userId = Request.Headers[UserIdHeader].ToString().Trim();
        if (string.IsNullOrEmpty(userId))
            return Unauthorized(new { message = "Bạn cần đăng nhập để xem danh sách người vote." });

        // 2. Hỏi PollService chủ survey là ai
        PollSurveyDto? survey;
        try
        {
            survey = await _pollClient.GetSurveyAsync(surveyId, cancellationToken);
        }
        catch (PollServiceUnavailableException)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable,
                new { message = "Dịch vụ khảo sát tạm thời không khả dụng, vui lòng thử lại sau." });
        }

        if (survey is null)
            return NotFound(new { message = $"Không tìm thấy khảo sát #{surveyId}." });

        // 3. Chỉ người tạo survey mới được xem
        if (string.IsNullOrEmpty(survey.CreatedBy) ||
            !string.Equals(survey.CreatedBy, userId, StringComparison.Ordinal))
            return StatusCode(StatusCodes.Status403Forbidden,
                new { message = "Chỉ người tạo khảo sát mới xem được danh sách người vote." });

        // 4. Lấy vote, gom theo người vote
        var votes = await _db.Votes
            .Where(v => v.SurveyId == surveyId)
            .ToListAsync(cancellationToken);

        var voters = votes
            .GroupBy(v => v.VoterId)
            .Select(g => new SurveyVoterResponse(
                VoterId: g.Key,
                VoterName: g.Select(v => v.VoterName).FirstOrDefault(n => !string.IsNullOrWhiteSpace(n)),
                OptionIds: g.Select(v => v.OptionId).OrderBy(id => id).ToList(),
                SubmittedAt: g.Min(v => v.SubmittedAt)))
            .OrderBy(v => v.SubmittedAt)
            .ToList();

        return Ok(voters);
    }

    [HttpDelete("survey/{surveyId:int}")]
    public async Task<IActionResult> DeleteSurveyVotes(int surveyId)
    {
        var votes = await _db.Votes.Where(v => v.SurveyId == surveyId).ToListAsync();
        if (votes.Count > 0)
        {
            _db.Votes.RemoveRange(votes);
            await _db.SaveChangesAsync();
        }
        return NoContent();
    }

    /// <summary>Giờ không ghi múi giờ (Unspecified) được coi là UTC.</summary>
    private static DateTime ToUtc(DateTime value) => value.Kind switch
    {
        DateTimeKind.Utc => value,
        DateTimeKind.Local => value.ToUniversalTime(),
        _ => DateTime.SpecifyKind(value, DateTimeKind.Utc)
    };
}
