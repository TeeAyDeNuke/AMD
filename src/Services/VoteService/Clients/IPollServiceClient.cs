namespace VoteService.Clients;

/// <summary>Client gọi PollService: GET {Services:PollService}/api/surveys/{id}.</summary>
public interface IPollServiceClient
{
    /// <summary>
    /// Trả về survey, hoặc null nếu PollService trả 404.
    /// Ném PollServiceUnavailableException khi PollService lỗi, timeout hoặc không kết nối được.
    /// </summary>
    Task<PollSurveyDto?> GetSurveyAsync(int surveyId, CancellationToken cancellationToken = default);
}

/// <summary>Dữ liệu survey VoteService cần (theo docs/API-CONTRACTS.md).</summary>
public record PollSurveyDto(
    int Id,
    string Title,
    bool AllowMultipleChoice,
    string Status,
    DateTime? ExpiresAt,
    List<PollOptionDto> Options,
    string? CreatedBy = null
);

public record PollOptionDto(int Id, int SurveyId, string OptionText);

public class PollServiceUnavailableException : Exception
{
    public PollServiceUnavailableException(string message, Exception? inner = null)
        : base(message, inner) { }
}
