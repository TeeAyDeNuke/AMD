using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VoteService.Controllers;
using VoteService.Data;
using VoteService.DTOs;

namespace PollSurvey.Tests;

public class VotesControllerTests
{
    private static VoteDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<VoteDbContext>()
            .UseInMemoryDatabase(databaseName: $"VoteTest_{Guid.NewGuid()}")
            .Options;
        return new VoteDbContext(options);
    }

    /// <summary>Tạo controller, giả lập header X-User-Id mà Gateway gắn vào.</summary>
    private static VotesController CreateController(VoteDbContext db, FakePollServiceClient poll, string? userId = "user-1")
    {
        var httpContext = new DefaultHttpContext();
        if (userId is not null)
            httpContext.Request.Headers[VotesController.UserIdHeader] = userId;

        return new VotesController(db, poll)
        {
            ControllerContext = new ControllerContext { HttpContext = httpContext }
        };
    }

    private static CastVoteRequest Single(int surveyId, int optionId) =>
        new(surveyId, optionId, null, null);

    // ---------- Vote hợp lệ ----------

    [Fact]
    public async Task CastVote_MultipleChoiceSurvey_ReturnsCreatedAndPersistsVotes()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient()
            .Add(FakePollServiceClient.Survey(1, new[] { 10, 11, 12 }, allowMultiple: true));
        var controller = CreateController(db, poll);

        var result = await controller.CastVote(new CastVoteRequest(1, null, new List<int> { 10, 11 }, "Tester"));

        Assert.IsType<CreatedResult>(result);
        Assert.Equal(2, await db.Votes.CountAsync());
        Assert.All(await db.Votes.ToListAsync(), v => Assert.Equal("user-1", v.VoterId));
    }

    [Fact]
    public async Task CastVote_SurveyNotExpiredYet_ReturnsCreated()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient()
            .Add(FakePollServiceClient.Survey(1, new[] { 10 }, expiresAt: DateTime.UtcNow.AddDays(1)));

        var result = await CreateController(db, poll).CastVote(Single(1, 10));

        Assert.IsType<CreatedResult>(result);
    }

    // ---------- Dữ liệu vào sai ----------

    [Fact]
    public async Task CastVote_NoOptionsSelected_ReturnsBadRequest()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient().Add(FakePollServiceClient.Survey(1, new[] { 10 }));

        var result = await CreateController(db, poll)
            .CastVote(new CastVoteRequest(1, null, new List<int>(), "Tester"));

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal(0, poll.CallCount); // không cần gọi PollService
    }

    [Fact]
    public async Task CastVote_MissingUserIdHeader_ReturnsUnauthorized()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient().Add(FakePollServiceClient.Survey(1, new[] { 10 }));

        var result = await CreateController(db, poll, userId: null).CastVote(Single(1, 10));

        Assert.IsType<UnauthorizedObjectResult>(result);
        Assert.Equal(0, await db.Votes.CountAsync());
    }

    // ---------- Vote trùng ----------

    [Fact]
    public async Task CastVote_SameUserVotesTwice_ReturnsConflict()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient().Add(FakePollServiceClient.Survey(1, new[] { 10, 11 }));
        var controller = CreateController(db, poll, "user-1");

        await controller.CastVote(Single(1, 10));
        var second = await controller.CastVote(Single(1, 11)); // đổi đáp án vẫn bị chặn

        Assert.IsType<ConflictObjectResult>(second);
        Assert.Equal(1, await db.Votes.CountAsync());
    }

    [Fact]
    public async Task CastVote_DifferentUsersSameSurvey_BothAccepted()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient().Add(FakePollServiceClient.Survey(1, new[] { 10 }));

        var r1 = await CreateController(db, poll, "user-1").CastVote(Single(1, 10));
        var r2 = await CreateController(db, poll, "user-2").CastVote(Single(1, 10));

        Assert.IsType<CreatedResult>(r1);
        Assert.IsType<CreatedResult>(r2);
        Assert.Equal(2, await db.Votes.CountAsync());
    }

    // ---------- Validate qua PollService ----------

    [Fact]
    public async Task CastVote_SurveyNotFound_ReturnsNotFound()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient(); // không có survey nào

        var result = await CreateController(db, poll).CastVote(Single(99, 10));

        Assert.IsType<NotFoundObjectResult>(result);
    }

    [Fact]
    public async Task CastVote_SurveyClosed_ReturnsBadRequest()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient()
            .Add(FakePollServiceClient.Survey(1, new[] { 10 }, status: "Closed"));

        var result = await CreateController(db, poll).CastVote(Single(1, 10));

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal(0, await db.Votes.CountAsync());
    }

    [Fact]
    public async Task CastVote_SurveyExpired_ReturnsBadRequest()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient()
            .Add(FakePollServiceClient.Survey(1, new[] { 10 }, expiresAt: DateTime.UtcNow.AddMinutes(-1)));

        var result = await CreateController(db, poll).CastVote(Single(1, 10));

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal(0, await db.Votes.CountAsync());
    }

    [Fact]
    public async Task CastVote_OptionNotInSurvey_ReturnsBadRequest()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient().Add(FakePollServiceClient.Survey(1, new[] { 10, 11 }));

        var result = await CreateController(db, poll).CastVote(Single(1, 999));

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal(0, await db.Votes.CountAsync());
    }

    [Fact]
    public async Task CastVote_MultipleOptionsOnSingleChoiceSurvey_ReturnsBadRequest()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient()
            .Add(FakePollServiceClient.Survey(1, new[] { 10, 11 }, allowMultiple: false));

        var result = await CreateController(db, poll)
            .CastVote(new CastVoteRequest(1, null, new List<int> { 10, 11 }, null));

        Assert.IsType<BadRequestObjectResult>(result);
        Assert.Equal(0, await db.Votes.CountAsync());
    }

    [Fact]
    public async Task CastVote_PollServiceDown_Returns503()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient { ThrowUnavailable = true };

        var result = await CreateController(db, poll).CastVote(Single(1, 10));

        var status = Assert.IsType<ObjectResult>(result);
        Assert.Equal(StatusCodes.Status503ServiceUnavailable, status.StatusCode);
        Assert.Equal(0, await db.Votes.CountAsync());
    }

    // ---------- Kết quả & xóa ----------

    [Fact]
    public async Task GetResults_ComputesAccurateCountsPercentagesAndVoters()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient().Add(FakePollServiceClient.Survey(5, new[] { 10, 11 }));

        // 3 người chọn Option 10, 1 người chọn Option 11 => 75% và 25%
        await CreateController(db, poll, "an").CastVote(Single(5, 10));
        await CreateController(db, poll, "binh").CastVote(Single(5, 10));
        await CreateController(db, poll, "chi").CastVote(Single(5, 10));
        await CreateController(db, poll, "dung").CastVote(Single(5, 11));

        var actionResult = await CreateController(db, poll).GetResults(5);

        var ok = Assert.IsType<OkObjectResult>(actionResult.Result);
        var response = Assert.IsType<SurveyResultsResponse>(ok.Value);
        Assert.Equal(4, response.TotalVotes);
        Assert.Equal(4, response.TotalVoters);
        Assert.Equal(2, response.Results.Count);

        var opt10 = response.Results.First(r => r.OptionId == 10);
        var opt11 = response.Results.First(r => r.OptionId == 11);
        Assert.Equal(3, opt10.Count);
        Assert.Equal(75.0, opt10.Percent);
        Assert.Equal(1, opt11.Count);
        Assert.Equal(25.0, opt11.Percent);
    }

    [Fact]
    public async Task GetResults_MultipleChoice_CountsEachVoterOnce()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient()
            .Add(FakePollServiceClient.Survey(6, new[] { 1, 2, 3 }, allowMultiple: true));

        await CreateController(db, poll, "an").CastVote(new CastVoteRequest(6, null, new List<int> { 1, 2, 3 }, null));
        await CreateController(db, poll, "binh").CastVote(new CastVoteRequest(6, null, new List<int> { 1 }, null));

        var ok = Assert.IsType<OkObjectResult>((await CreateController(db, poll).GetResults(6)).Result);
        var response = Assert.IsType<SurveyResultsResponse>(ok.Value);

        Assert.Equal(4, response.TotalVotes);
        Assert.Equal(2, response.TotalVoters);
    }

    [Fact]
    public async Task DeleteSurveyVotes_RemovesAllVotesForTargetSurvey()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient()
            .Add(FakePollServiceClient.Survey(7, new[] { 1 }))
            .Add(FakePollServiceClient.Survey(8, new[] { 2 }));

        await CreateController(db, poll, "an").CastVote(Single(7, 1));
        await CreateController(db, poll, "binh").CastVote(Single(8, 2));

        var result = await CreateController(db, poll).DeleteSurveyVotes(7);

        Assert.IsType<NoContentResult>(result);
        Assert.Equal(0, await db.Votes.CountAsync(v => v.SurveyId == 7));
        Assert.Equal(1, await db.Votes.CountAsync(v => v.SurveyId == 8));
    }


    // ---------- Ai đã vote (GET /api/votes/survey/{id}/voters) ----------

    [Fact]
    public async Task GetVoters_Owner_ReturnsVotersGroupedByVoter()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient()
            .Add(FakePollServiceClient.Survey(6, new[] { 1, 2, 3 }, allowMultiple: true, createdBy: "long"));

        await CreateController(db, poll, "an").CastVote(new CastVoteRequest(6, null, new List<int> { 3, 1 }, "An"));
        await CreateController(db, poll, "binh").CastVote(new CastVoteRequest(6, 2, null, "Bình"));

        var result = await CreateController(db, poll, "long").GetVoters(6);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var voters = Assert.IsType<List<SurveyVoterResponse>>(ok.Value);
        Assert.Equal(2, voters.Count); // 2 người, dù "an" có 2 dòng vote

        var an = voters.Single(v => v.VoterId == "an");
        Assert.Equal("An", an.VoterName);
        Assert.Equal(new List<int> { 1, 3 }, an.OptionIds); // đã gộp và sắp xếp

        var binh = voters.Single(v => v.VoterId == "binh");
        Assert.Equal(new List<int> { 2 }, binh.OptionIds);
    }

    [Fact]
    public async Task GetVoters_NotOwner_Returns403()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient()
            .Add(FakePollServiceClient.Survey(6, new[] { 1 }, createdBy: "long"));
        await CreateController(db, poll, "an").CastVote(Single(6, 1));

        var result = await CreateController(db, poll, "dat").GetVoters(6);

        var forbidden = Assert.IsType<ObjectResult>(result.Result);
        Assert.Equal(StatusCodes.Status403Forbidden, forbidden.StatusCode);
    }

    [Fact]
    public async Task GetVoters_VoterOfSurveyButNotOwner_Returns403()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient()
            .Add(FakePollServiceClient.Survey(6, new[] { 1 }, createdBy: "long"));
        await CreateController(db, poll, "an").CastVote(Single(6, 1));

        // "an" đã vote survey này nhưng vẫn không phải chủ => không được xem
        var result = await CreateController(db, poll, "an").GetVoters(6);

        var forbidden = Assert.IsType<ObjectResult>(result.Result);
        Assert.Equal(StatusCodes.Status403Forbidden, forbidden.StatusCode);
    }

    [Fact]
    public async Task GetVoters_SurveyWithoutCreatedBy_Returns403()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient()
            .Add(FakePollServiceClient.Survey(6, new[] { 1 })); // survey cũ, không có chủ

        var result = await CreateController(db, poll, "long").GetVoters(6);

        var forbidden = Assert.IsType<ObjectResult>(result.Result);
        Assert.Equal(StatusCodes.Status403Forbidden, forbidden.StatusCode);
    }

    [Fact]
    public async Task GetVoters_MissingUserIdHeader_Returns401()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient()
            .Add(FakePollServiceClient.Survey(6, new[] { 1 }, createdBy: "long"));

        var result = await CreateController(db, poll, userId: null).GetVoters(6);

        Assert.IsType<UnauthorizedObjectResult>(result.Result);
        Assert.Equal(0, poll.CallCount); // chưa đăng nhập thì không cần hỏi PollService
    }

    [Fact]
    public async Task GetVoters_SurveyNotFound_Returns404()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient();

        var result = await CreateController(db, poll, "long").GetVoters(99);

        Assert.IsType<NotFoundObjectResult>(result.Result);
    }

    [Fact]
    public async Task GetVoters_PollServiceDown_Returns503()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient { ThrowUnavailable = true };

        var result = await CreateController(db, poll, "long").GetVoters(6);

        var status = Assert.IsType<ObjectResult>(result.Result);
        Assert.Equal(StatusCodes.Status503ServiceUnavailable, status.StatusCode);
    }

    [Fact]
    public async Task GetVoters_NoVotesYet_ReturnsEmptyList()
    {
        await using var db = CreateDbContext();
        var poll = new FakePollServiceClient()
            .Add(FakePollServiceClient.Survey(6, new[] { 1 }, createdBy: "long"));

        var result = await CreateController(db, poll, "long").GetVoters(6);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        Assert.Empty(Assert.IsType<List<SurveyVoterResponse>>(ok.Value));
    }
}