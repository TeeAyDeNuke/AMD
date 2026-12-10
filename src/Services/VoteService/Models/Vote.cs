namespace VoteService.Models;

public class Vote
{
    public int Id { get; set; }
    public int SurveyId { get; set; }
    public int OptionId { get; set; }

    /// <summary>Id người vote, lấy từ header X-User-Id (Gateway gắn từ claim "sub" của JWT).</summary>
    public string VoterId { get; set; } = string.Empty;

    /// <summary>Tên hiển thị (tùy chọn), không dùng để xác định danh tính.</summary>
    public string? VoterName { get; set; }

    public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;
}