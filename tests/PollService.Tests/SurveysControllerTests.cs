using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using PollService.Controllers;
using PollService.Data;
using PollService.DTOs;
using PollService.Models;
using Microsoft.AspNetCore.Http;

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
    private static SurveysController CreateController(PollDbContext db, string? userId = null, string? role = null)
    {
        var controller = new SurveysController(db);
        var httpContext = new DefaultHttpContext();
        if (!string.IsNullOrEmpty(userId))
            httpContext.Request.Headers["X-User-Id"] = userId;
        if (!string.IsNullOrEmpty(role))
            httpContext.Request.Headers["X-User-Role"] = role;
        controller.ControllerContext = new ControllerContext { HttpContext = httpContext };
        return controller;
    }

    [Fact]
    public async Task Update_ByOwner_UpdatesSurveySuccessfully()
    {
        await using var db = CreateDbContext();
        var survey = new Survey
        {
            Title = "Tiêu đề cũ",
            CreatedBy = "user-1",
            Options = new List<Option> { new() { OptionText = "A" }, new() { OptionText = "B" } }
        };
        db.Surveys.Add(survey);
        await db.SaveChangesAsync();

        var controller = CreateController(db, userId: "user-1");
        var expires = DateTime.UtcNow.AddDays(3);
        var req = new UpdateSurveyRequest("Tiêu đề mới", "Mô tả mới", true, expires,
            new List<CreateOptionRequest> { new("X"), new("Y"), new("Z") });

        var result = await controller.Update(survey.Id, req);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var updated = Assert.IsType<Survey>(ok.Value);
        Assert.Equal("Tiêu đề mới", updated.Title);
        Assert.True(updated.AllowMultipleChoice);
        Assert.Equal(3, updated.Options.Count);
    }

    [Fact]
    public async Task Update_ByOtherUser_ReturnsForbid()
    {
        await using var db = CreateDbContext();
        var survey = new Survey { Title = "Bài của user-1", CreatedBy = "user-1" };
        db.Surveys.Add(survey);
        await db.SaveChangesAsync();

        var controller = CreateController(db, userId: "user-2");
        var req = new UpdateSurveyRequest("Sửa trộm", null, false, null, null);

        var result = await controller.Update(survey.Id, req);

        var forbid = Assert.IsType<ObjectResult>(result.Result);
        Assert.Equal(StatusCodes.Status403Forbidden, forbid.StatusCode);
    }

    [Fact]
    public async Task Close_ByOwner_SetsStatusToClosed()
    {
        await using var db = CreateDbContext();
        var survey = new Survey { Title = "Khảo sát đang mở", Status = "Open", CreatedBy = "user-1" };
        db.Surveys.Add(survey);
        await db.SaveChangesAsync();

        var controller = CreateController(db, userId: "user-1");
        var result = await controller.Close(survey.Id);

        var ok = Assert.IsType<OkObjectResult>(result.Result);
        var closed = Assert.IsType<Survey>(ok.Value);
        Assert.Equal("Closed", closed.Status);
    }

    [Fact]
    public async Task Close_ByOtherUser_ReturnsForbid()
    {
        await using var db = CreateDbContext();
        var survey = new Survey { Title = "Khảo sát đang mở", Status = "Open", CreatedBy = "user-1" };
        db.Surveys.Add(survey);
        await db.SaveChangesAsync();

        var controller = CreateController(db, userId: "user-2");
        var result = await controller.Close(survey.Id);

        var forbid = Assert.IsType<ObjectResult>(result.Result);
        Assert.Equal(StatusCodes.Status403Forbidden, forbid.StatusCode);
    }

    [Fact]
    public async Task Delete_ByOtherUser_ReturnsForbid_And_AdminCanDelete()
    {
        await using var db = CreateDbContext();
        var survey = new Survey { Title = "Bài của user-1", CreatedBy = "user-1" };
        db.Surveys.Add(survey);
        await db.SaveChangesAsync();

        var otherController = CreateController(db, userId: "user-2", role: "Creator");
        var forbidResult = await otherController.Delete(survey.Id);
        var forbid = Assert.IsType<ObjectResult>(forbidResult);
        Assert.Equal(StatusCodes.Status403Forbidden, forbid.StatusCode);

        var adminController = CreateController(db, userId: "admin-1", role: "Admin");
        var deleteResult = await adminController.Delete(survey.Id);
        Assert.IsType<NoContentResult>(deleteResult);
        Assert.Equal(0, await db.Surveys.CountAsync());
    }

    [Fact]
    public async Task GetMine_WithoutUserHeader_ReturnsUnauthorized()
    {
        await using var db = CreateDbContext();
        var controller = CreateController(db);

        var actionResult = await controller.GetMine();

        Assert.IsType<UnauthorizedObjectResult>(actionResult.Result);
    }

    [Fact]
    public async Task GetMine_WithUserHeader_ReturnsOnlyOwnSurveys()
    {
        await using var db = CreateDbContext();
        db.Surveys.AddRange(
            new Survey
            {
                Title = "Khảo sát 1 của user-1",
                CreatedBy = "user-1",
                CreatedAt = DateTime.UtcNow.AddMinutes(-10),
                Options = new List<Option> { new() { OptionText = "A" }, new() { OptionText = "B" } }
            },
            new Survey
            {
                Title = "Khảo sát của user-2",
                CreatedBy = "user-2",
                CreatedAt = DateTime.UtcNow.AddMinutes(-5),
                Options = new List<Option> { new() { OptionText = "C" }, new() { OptionText = "D" } }
            },
            new Survey
            {
                Title = "Khảo sát 2 của user-1",
                CreatedBy = "user-1",
                CreatedAt = DateTime.UtcNow,
                Options = new List<Option> { new() { OptionText = "E" }, new() { OptionText = "F" } }
            }
        );
        await db.SaveChangesAsync();

        var controller = CreateController(db, userId: "user-1");
        var actionResult = await controller.GetMine();

        var ok = Assert.IsType<OkObjectResult>(actionResult.Result);
        var surveys = Assert.IsAssignableFrom<IEnumerable<Survey>>(ok.Value).ToList();
        Assert.Equal(2, surveys.Count);
        Assert.All(surveys, s => Assert.Equal("user-1", s.CreatedBy));
        Assert.Equal("Khảo sát 2 của user-1", surveys[0].Title);
    }
}
