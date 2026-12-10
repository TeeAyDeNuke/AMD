using VoteService.Clients;

namespace PollSurvey.Tests;

/// <summary>
/// Mock thủ công cho IPollServiceClient: trả survey cài sẵn, hoặc ném lỗi để giả lập PollService sập.
/// </summary>
public class FakePollServiceClient : IPollServiceClient
{
    private readonly Dictionary<int, PollSurveyDto> _surveys = new();

    public bool ThrowUnavailable { get; set; }
    public int CallCount { get; private set; }

    public FakePollServiceClient Add(PollSurveyDto survey)
    {
        _surveys[survey.Id] = survey;
        return this;
    }

    public Task<PollSurveyDto?> GetSurveyAsync(int surveyId, CancellationToken cancellationToken = default)
    {
        CallCount++;
        if (ThrowUnavailable)
            throw new PollServiceUnavailableException("PollService giả lập đang lỗi.");

        _surveys.TryGetValue(surveyId, out var survey);
        return Task.FromResult<PollSurveyDto?>(survey);
    }

    /// <summary>Tạo nhanh survey với các optionId cho trước.</summary>
    public static PollSurveyDto Survey(
        int id,
        int[] optionIds,
        bool allowMultiple = false,
        string status = "Open",
        DateTime? expiresAt = null,
        string? createdBy = null)
    {
        var options = optionIds.Select(o => new PollOptionDto(o, id, $"Option {o}")).ToList();
        return new PollSurveyDto(id, $"Survey {id}", allowMultiple, status, expiresAt, options, createdBy);
    }
}