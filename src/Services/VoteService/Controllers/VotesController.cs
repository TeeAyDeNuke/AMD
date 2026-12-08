using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VoteService.Data;
using VoteService.DTOs;
using VoteService.Models;

namespace VoteService.Controllers;

[ApiController]
[Route("api/[controller]")]
public class VotesController : ControllerBase
{
    private readonly VoteDbContext _db;

    public VotesController(VoteDbContext db)
    {
        _db = db;
    }

    [HttpPost]
    public async Task<IActionResult> CastVote([FromBody] CastVoteRequest request)
    {
        if (request.SurveyId <= 0)
            return BadRequest(new { message = "SurveyId không hợp lệ." });

        var selectedIds = new HashSet<int>();
        if (request.OptionId.HasValue && request.OptionId.Value > 0)
            selectedIds.Add(request.OptionId.Value);

        if (request.OptionIds is not null)
        {
            foreach (var id in request.OptionIds.Where(id => id > 0))
                selectedIds.Add(id);
        }

        if (selectedIds.Count == 0)
            return BadRequest(new { message = "Vui lòng chọn ít nhất 1 đáp án." });

        var now = DateTime.UtcNow;
        var voterName = string.IsNullOrWhiteSpace(request.VoterName) ? "Ẩn danh" : request.VoterName.Trim();

        var votes = selectedIds.Select(optionId => new Vote
        {
            SurveyId = request.SurveyId,
            OptionId = optionId,
            VoterName = voterName,
            SubmittedAt = now
        }).ToList();

        _db.Votes.AddRange(votes);
        await _db.SaveChangesAsync();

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
        var totalVoters = votes
            .Select(v => new { v.VoterName, v.SubmittedAt })
            .Distinct()
            .Count();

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
}
