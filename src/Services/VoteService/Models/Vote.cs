namespace VoteService.Models;

public class Vote
{
    public int Id { get; set; }
    public int SurveyId { get; set; }
    public int OptionId { get; set; }
    public string? VoterName { get; set; }
    public DateTime SubmittedAt { get; set; } = DateTime.UtcNow;
}
