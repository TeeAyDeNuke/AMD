using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PollService.Data;
using PollService.DTOs;
using PollService.Models;

namespace PollService.Controllers;

[ApiController]
[Route("api/[controller]")]
public class SurveysController : ControllerBase
{
    private readonly PollDbContext _db;
    private readonly IHttpClientFactory? _httpClientFactory;

    public SurveysController(PollDbContext db, IHttpClientFactory? httpClientFactory = null)
    {
        _db = db;
        _httpClientFactory = httpClientFactory;
    }

    [HttpGet]
    public async Task<ActionResult<IEnumerable<Survey>>> GetAll()
    {
        var surveys = await _db.Surveys
            .Include(s => s.Options)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync();

        return Ok(surveys);
    }

    [HttpGet("mine")]
    public async Task<ActionResult<IEnumerable<Survey>>> GetMine()
    {
        var userId = GetUserId();
        if (string.IsNullOrWhiteSpace(userId))
            return Unauthorized(new { message = "Thiếu thông tin người dùng (X-User-Id)." });

        var surveys = await _db.Surveys
            .Include(s => s.Options)
            .Where(s => s.CreatedBy == userId)
            .OrderByDescending(s => s.CreatedAt)
            .ToListAsync();

        return Ok(surveys);
    }

    [HttpGet("{id:int}")]
    public async Task<ActionResult<Survey>> GetById(int id)
    {
        var survey = await _db.Surveys
            .Include(s => s.Options)
            .FirstOrDefaultAsync(s => s.Id == id);

        if (survey is null)
            return NotFound(new { message = $"Không tìm thấy khảo sát #{id}" });

        return Ok(survey);
    }

    [HttpPost]
    public async Task<ActionResult<Survey>> Create([FromBody] CreateSurveyRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Title))
            return BadRequest(new { message = "Tiêu đề khảo sát không được để trống." });

        var validOptions = (request.Options ?? new List<CreateOptionRequest>())
            .Where(o => !string.IsNullOrWhiteSpace(o.OptionText))
            .Select(o => new Option { OptionText = o.OptionText.Trim() })
            .ToList();

        if (validOptions.Count < 2)
            return BadRequest(new { message = "Cần ít nhất 2 lựa chọn hợp lệ." });

        var survey = new Survey
        {
            Title = request.Title.Trim(),
            Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim(),
            AllowMultipleChoice = request.AllowMultipleChoice,
            Status = "Open",
            ExpiresAt = request.ExpiresAt,
            CreatedBy = GetUserId(),
            CreatedAt = DateTime.UtcNow,
            Options = validOptions
        };

        _db.Surveys.Add(survey);
        await _db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetById), new { id = survey.Id }, survey);
    }

    [HttpPut("{id:int}")]
    public async Task<ActionResult<Survey>> Update(int id, [FromBody] UpdateSurveyRequest request)
    {
        var survey = await _db.Surveys
            .Include(s => s.Options)
            .FirstOrDefaultAsync(s => s.Id == id);

        if (survey is null)
            return NotFound(new { message = $"Không tìm thấy khảo sát #{id}" });

        if (!CanModify(survey))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Bạn không có quyền thao tác trên khảo sát này." });

        if (string.IsNullOrWhiteSpace(request.Title))
            return BadRequest(new { message = "Tiêu đề khảo sát không được để trống." });

        survey.Title = request.Title.Trim();
        survey.Description = string.IsNullOrWhiteSpace(request.Description) ? null : request.Description.Trim();
        survey.AllowMultipleChoice = request.AllowMultipleChoice;
        survey.ExpiresAt = request.ExpiresAt;

        if (request.Options is not null)
        {
            var validOptions = request.Options
                .Where(o => !string.IsNullOrWhiteSpace(o.OptionText))
                .Select(o => new Option { SurveyId = survey.Id, OptionText = o.OptionText.Trim() })
                .ToList();

            if (validOptions.Count < 2)
                return BadRequest(new { message = "Cần ít nhất 2 lựa chọn hợp lệ." });

            _db.Options.RemoveRange(survey.Options);
            survey.Options = validOptions;
        }

        await _db.SaveChangesAsync();
        return Ok(survey);
    }

    [HttpPost("{id:int}/close")]
    public async Task<ActionResult<Survey>> Close(int id)
    {
        var survey = await _db.Surveys
            .Include(s => s.Options)
            .FirstOrDefaultAsync(s => s.Id == id);

        if (survey is null)
            return NotFound(new { message = $"Không tìm thấy khảo sát #{id}" });

        if (!CanModify(survey))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Bạn không có quyền thao tác trên khảo sát này." });

        survey.Status = "Closed";
        await _db.SaveChangesAsync();

        return Ok(survey);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var survey = await _db.Surveys.FindAsync(id);
        if (survey is null)
            return NotFound(new { message = $"Không tìm thấy khảo sát #{id}" });

        if (!CanModify(survey))
            return StatusCode(StatusCodes.Status403Forbidden, new { message = "Bạn không có quyền thao tác trên khảo sát này." });

        _db.Surveys.Remove(survey);
        await _db.SaveChangesAsync();

        // Gọi sang VoteService để dọn sạch các phiếu bầu thuộc khảo sát vừa xóa
        if (_httpClientFactory is not null)
        {
            try
            {
                var client = _httpClientFactory.CreateClient("VoteService");
                await client.DeleteAsync($"/api/votes/survey/{id}");
            }
            catch
            {
                // Không làm lỗi lệnh xóa khảo sát nếu VoteService tạm thời không phản hồi
            }
        }

        return NoContent();
    }

    private string? GetUserId()
    {
        var id = HttpContext?.Request?.Headers["X-User-Id"].ToString();
        return string.IsNullOrWhiteSpace(id) ? null : id.Trim();
    }

    private bool CanModify(Survey survey)
    {
        var role = HttpContext?.Request?.Headers["X-User-Role"].ToString();
        if (string.Equals(role, "Admin", StringComparison.OrdinalIgnoreCase))
            return true;

        if (string.IsNullOrWhiteSpace(survey.CreatedBy))
            return true;

        return string.Equals(survey.CreatedBy, GetUserId(), StringComparison.Ordinal);
    }
}