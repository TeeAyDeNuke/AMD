using System.Text.Json.Serialization;

namespace PollService.Models;

public class Survey
{
    public int Id { get; set; }
    public string Title { get; set; } = string.Empty;
    public string? Description { get; set; }
    public bool AllowMultipleChoice { get; set; }

    public string Status { get; set; } = "Open";
    public DateTime? ExpiresAt { get; set; }
    public string? CreatedBy { get; set; }

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public List<Option> Options { get; set; } = new();
}

public class Option
{
    public int Id { get; set; }
    public int SurveyId { get; set; }
    public string OptionText { get; set; } = string.Empty;

    [JsonIgnore]
    public Survey? Survey { get; set; }
}
