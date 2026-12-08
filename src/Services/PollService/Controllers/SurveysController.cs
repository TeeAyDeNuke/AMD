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

    public SurveysController(PollDbContext db)
    {
        _db = db;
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
            CreatedAt = DateTime.UtcNow,
            Options = validOptions
        };

        _db.Surveys.Add(survey);
        await _db.SaveChangesAsync();

        return CreatedAtAction(nameof(GetById), new { id = survey.Id }, survey);
    }

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id)
    {
        var survey = await _db.Surveys.FindAsync(id);
        if (survey is null)
            return NotFound(new { message = $"Không tìm thấy khảo sát #{id}" });

        _db.Surveys.Remove(survey);
        await _db.SaveChangesAsync();

        return NoContent();
    }
}
