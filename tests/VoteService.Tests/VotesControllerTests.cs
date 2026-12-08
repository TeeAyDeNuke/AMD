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

    [Fact]
    public async Task CastVote_ValidOptions_ReturnsCreatedAndPersistsVotes()
    {
        await using var db = CreateDbContext();
        var controller = new VotesController(db);

        var request = new CastVoteRequest(
            SurveyId: 1,
            OptionId: null,
            OptionIds: new List<int> { 10, 11 },
            VoterName: "Tester"
        );

        var result = await controller.CastVote(request);

        Assert.IsType<CreatedResult>(result);
        Assert.Equal(2, await db.Votes.CountAsync());
    }

    [Fact]
    public async Task CastVote_NoOptionsSelected_ReturnsBadRequest()
    {
        await using var db = CreateDbContext();
        var controller = new VotesController(db);

        var request = new CastVoteRequest(
            SurveyId: 1,
            OptionId: null,
            OptionIds: new List<int>(),
            VoterName: "Tester"
        );

        var result = await controller.CastVote(request);

        Assert.IsType<BadRequestObjectResult>(result);
    }

    [Fact]
    public async Task GetResults_ComputesAccurateCountsAndPercentages()
    {
        await using var db = CreateDbContext();
        var controller = new VotesController(db);

        // 3 phiếu chọn Option 10, 1 phiếu chọn Option 11 => 75% và 25%
        await controller.CastVote(new CastVoteRequest(5, 10, null, "An"));
        await controller.CastVote(new CastVoteRequest(5, 10, null, "Bình"));
        await controller.CastVote(new CastVoteRequest(5, 10, null, "Chi"));
        await controller.CastVote(new CastVoteRequest(5, 11, null, "Dũng"));

        var actionResult = await controller.GetResults(5);

        var ok = Assert.IsType<OkObjectResult>(actionResult.Result);
        var response = Assert.IsType<SurveyResultsResponse>(ok.Value);
        Assert.Equal(4, response.TotalVotes);
        Assert.Equal(2, response.Results.Count);

        var opt10 = response.Results.First(r => r.OptionId == 10);
        var opt11 = response.Results.First(r => r.OptionId == 11);
        Assert.Equal(3, opt10.Count);
        Assert.Equal(75.0, opt10.Percent);
        Assert.Equal(1, opt11.Count);
        Assert.Equal(25.0, opt11.Percent);
    }

    [Fact]
    public async Task DeleteSurveyVotes_RemovesAllVotesForTargetSurvey()
    {
        await using var db = CreateDbContext();
        var controller = new VotesController(db);

        await controller.CastVote(new CastVoteRequest(7, 1, null, "An"));
        await controller.CastVote(new CastVoteRequest(8, 2, null, "Bình"));

        var result = await controller.DeleteSurveyVotes(7);

        Assert.IsType<NoContentResult>(result);
        Assert.Equal(0, await db.Votes.CountAsync(v => v.SurveyId == 7));
        Assert.Equal(1, await db.Votes.CountAsync(v => v.SurveyId == 8));
    }
}
