using System.Net;
using System.Text;
using Microsoft.Extensions.Logging.Abstractions;
using VoteService.Clients;

namespace PollSurvey.Tests;

/// <summary>Test PollServiceClient với HttpMessageHandler giả, không cần PollService thật.</summary>
public class PollServiceClientTests
{
    private class StubHandler : HttpMessageHandler
    {
        private readonly Func<HttpRequestMessage, HttpResponseMessage> _respond;
        public HttpRequestMessage? LastRequest { get; private set; }

        public StubHandler(Func<HttpRequestMessage, HttpResponseMessage> respond) => _respond = respond;

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            LastRequest = request;
            return Task.FromResult(_respond(request));
        }
    }

    private static PollServiceClient CreateClient(StubHandler handler) =>
        new(new HttpClient(handler) { BaseAddress = new Uri("http://poll-service:8080/") },
            NullLogger<PollServiceClient>.Instance);

    [Fact]
    public async Task GetSurveyAsync_Ok_ParsesSurvey()
    {
        const string json = """
        {
          "id": 1, "title": "T", "description": null, "allowMultipleChoice": true,
          "status": "Open", "expiresAt": "2026-12-31T00:00:00Z", "createdBy": "u", "createdAt": "2026-12-01T00:00:00Z",
          "options": [ { "id": 10, "surveyId": 1, "optionText": "A" }, { "id": 11, "surveyId": 1, "optionText": "B" } ]
        }
        """;
        var handler = new StubHandler(_ => new HttpResponseMessage(HttpStatusCode.OK)
        {
            Content = new StringContent(json, Encoding.UTF8, "application/json")
        });

        var survey = await CreateClient(handler).GetSurveyAsync(1);

        Assert.NotNull(survey);
        Assert.True(survey!.AllowMultipleChoice);
        Assert.Equal("Open", survey.Status);
        Assert.Equal(new[] { 10, 11 }, survey.Options.Select(o => o.Id));
        Assert.Equal("http://poll-service:8080/api/surveys/1", handler.LastRequest!.RequestUri!.ToString());
    }

    [Fact]
    public async Task GetSurveyAsync_NotFound_ReturnsNull()
    {
        var handler = new StubHandler(_ => new HttpResponseMessage(HttpStatusCode.NotFound));

        Assert.Null(await CreateClient(handler).GetSurveyAsync(1));
    }

    [Fact]
    public async Task GetSurveyAsync_ServerError_ThrowsUnavailable()
    {
        var handler = new StubHandler(_ => new HttpResponseMessage(HttpStatusCode.InternalServerError));

        await Assert.ThrowsAsync<PollServiceUnavailableException>(() => CreateClient(handler).GetSurveyAsync(1));
    }

    [Fact]
    public async Task GetSurveyAsync_ConnectionFailed_ThrowsUnavailable()
    {
        var handler = new StubHandler(_ => throw new HttpRequestException("Connection refused"));

        await Assert.ThrowsAsync<PollServiceUnavailableException>(() => CreateClient(handler).GetSurveyAsync(1));
    }
}