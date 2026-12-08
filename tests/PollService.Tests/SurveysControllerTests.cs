using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PollService.Controllers;
using PollService.Data;
using PollService.DTOs;
using PollService.Models;

namespace PollSurvey.Tests;

public class SurveysControllerTests
{
    private static PollDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<PollDbContext>()
            .UseInMemoryDatabase(databaseName: $"PollTest_{Guid.NewGuid()}")
            .Options;
        return new PollDbContext(options);
    }

    [Fact]
    public async Task Create_ValidSurvey_ReturnsCreatedWithOptions()
    {
        await using var db = CreateDbContext();
        var controller = new SurveysController(db);

        var request = new CreateSurveyRequest(
            Title: "Chiều nay uống gì?",
            Description: "Test tạo khảo sát",
            AllowMultipleChoice: false,
            Options: new List<CreateOptionRequest>
            {
                new("Trà sữa"),
                new("Cà phê")
            }
        );

        var actionResult = await controller.Create(request);

        var created = Assert.IsType<CreatedAtActionResult>(actionResult.Result);
        var survey = Assert.IsType<Survey>(created.Value);
        Assert.Equal("Chiều nay uống gì?", survey.Title);
        Assert.Equal(2, survey.Options.Count);
        Assert.Equal(1, await db.Surveys.CountAsync());
    }

    [Fact]
    public async Task Create_EmptyTitle_ReturnsBadRequest()
    {
        await using var db = CreateDbContext();
        var controller = new SurveysController(db);

        var request = new CreateSurveyRequest(
            Title: "   ",
            Description: null,
            AllowMultipleChoice: false,
            Options: new List<CreateOptionRequest> { new("A"), new("B") }
        );

        var actionResult = await controller.Create(request);

        Assert.IsType<BadRequestObjectResult>(actionResult.Result);
    }

    [Fact]
    public async Task Create_LessThanTwoOptions_ReturnsBadRequest()
    {
        await using var db = CreateDbContext();
        var controller = new SurveysController(db);

        var request = new CreateSurveyRequest(
            Title: "Chỉ có 1 đáp án",
            Description: null,
            AllowMultipleChoice: false,
            Options: new List<CreateOptionRequest> { new("Duy nhất 1") }
        );

        var actionResult = await controller.Create(request);

        Assert.IsType<BadRequestObjectResult>(actionResult.Result);
    }

    [Fact]
    public async Task GetById_NonExistingId_ReturnsNotFound()
    {
        await using var db = CreateDbContext();
        var controller = new SurveysController(db);

        var actionResult = await controller.GetById(999);

        Assert.IsType<NotFoundObjectResult>(actionResult.Result);
    }

    [Fact]
    public async Task Delete_ExistingSurvey_ReturnsNoContentAndRemovesRecord()
    {
        await using var db = CreateDbContext();
        var survey = new Survey
        {
            Title = "Khảo sát cần xóa",
            Options = new List<Option>
            {
                new() { OptionText = "A" },
                new() { OptionText = "B" }
            }
        };
        db.Surveys.Add(survey);
        await db.SaveChangesAsync();

        var controller = new SurveysController(db);
        var result = await controller.Delete(survey.Id);

        Assert.IsType<NoContentResult>(result);
        Assert.Equal(0, await db.Surveys.CountAsync());
    }
}
