using System.Net;

namespace VoteService.Clients;

/// <summary>Typed HttpClient, đăng ký trong Program.cs bằng AddHttpClient.</summary>
public class PollServiceClient : IPollServiceClient
{
    private readonly HttpClient _http;
    private readonly ILogger<PollServiceClient> _logger;

    public PollServiceClient(HttpClient http, ILogger<PollServiceClient> logger)
    {
        _http = http;
        _logger = logger;
    }

    public async Task<PollSurveyDto?> GetSurveyAsync(int surveyId, CancellationToken cancellationToken = default)
    {
        HttpResponseMessage response;
        try
        {
            response = await _http.GetAsync($"api/surveys/{surveyId}", cancellationToken);
        }
        catch (Exception ex) when (ex is HttpRequestException or TaskCanceledException)
        {
            // Không kết nối được hoặc timeout
            _logger.LogWarning(ex, "Không gọi được PollService cho survey {SurveyId}", surveyId);
            throw new PollServiceUnavailableException("Không kết nối được PollService.", ex);
        }

        using (response)
        {
            if (response.StatusCode == HttpStatusCode.NotFound)
                return null;

            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning("PollService trả {StatusCode} cho survey {SurveyId}",
                    (int)response.StatusCode, surveyId);
                throw new PollServiceUnavailableException(
                    $"PollService trả về lỗi {(int)response.StatusCode}.");
            }

            try
            {
                return await response.Content.ReadFromJsonAsync<PollSurveyDto>(cancellationToken: cancellationToken);
            }
            catch (Exception ex) when (ex is System.Text.Json.JsonException or NotSupportedException)
            {
                _logger.LogWarning(ex, "Dữ liệu survey {SurveyId} từ PollService không đọc được", surveyId);
                throw new PollServiceUnavailableException("Dữ liệu từ PollService không hợp lệ.", ex);
            }
        }
    }
}