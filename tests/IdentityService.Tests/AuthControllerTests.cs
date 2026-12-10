using System.IdentityModel.Tokens.Jwt;
using IdentityService.Controllers;
using IdentityService.Data;
using IdentityService.DTOs;
using IdentityService.Services;
using IdentityService.Models;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace IdentityService.Tests;

public class AuthControllerTests
{
    private const string TestSecret = "amd201-unit-test-super-secret-key-32-chars!";

    private static IdentityDbContext CreateDbContext()
    {
        var options = new DbContextOptionsBuilder<IdentityDbContext>()
            .UseInMemoryDatabase(databaseName: $"IdentityTest_{Guid.NewGuid()}")
            .Options;
        return new IdentityDbContext(options);
    }

    private static JwtTokenService CreateJwtService()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Issuer"] = "amd201-identity",
                ["Jwt:Audience"] = "amd201-pollsurvey",
                ["Jwt:Secret"] = TestSecret,
                ["Jwt:ExpiresMinutes"] = "60"
            })
            .Build();
        return new JwtTokenService(config);
    }

    [Fact]
    public async Task Register_ValidRequest_ReturnsCreatedWithJwtAndSavesHashedPassword()
    {
        await using var db = CreateDbContext();
        var controller = new AuthController(db, CreateJwtService());

        var actionResult = await controller.Register(new RegisterRequest("student01", "secret123", "Creator"));

        var created = Assert.IsType<CreatedResult>(actionResult.Result);
        var response = Assert.IsType<AuthResponse>(created.Value);
        Assert.Equal("student01", response.Username);
        Assert.Equal("Creator", response.Role);
        Assert.False(string.IsNullOrWhiteSpace(response.Token));
        Assert.True(response.ExpiresAt > DateTime.UtcNow);

        var savedUser = await db.Users.SingleAsync();
        Assert.Equal(savedUser.Id.ToString(), response.UserId);
        Assert.NotEqual("secret123", savedUser.PasswordHash);
        Assert.True(PasswordHelper.Verify("secret123", savedUser.PasswordHash));

        var jwt = new JwtSecurityTokenHandler().ReadJwtToken(response.Token);
        Assert.Equal(savedUser.Id.ToString(), jwt.Claims.First(c => c.Type == "sub").Value);
        Assert.Equal("student01", jwt.Claims.First(c => c.Type == "name").Value);
        Assert.Equal("Creator", jwt.Claims.First(c => c.Type == "role").Value);
    }

    [Fact]
    public async Task Register_EmptyRole_DefaultsToCreator()
    {
        await using var db = CreateDbContext();
        var controller = new AuthController(db, CreateJwtService());

        var actionResult = await controller.Register(new RegisterRequest("student02", "secret123", null));

        var created = Assert.IsType<CreatedResult>(actionResult.Result);
        var response = Assert.IsType<AuthResponse>(created.Value);
        Assert.Equal("Creator", response.Role);
    }

    [Fact]
    public async Task Register_RoleCaseInsensitive_NormalizesRole()
    {
        await using var db = CreateDbContext();
        var controller = new AuthController(db, CreateJwtService());

        var actionResult = await controller.Register(new RegisterRequest("voter01", "secret123", "vOtEr"));

        var created = Assert.IsType<CreatedResult>(actionResult.Result);
        var response = Assert.IsType<AuthResponse>(created.Value);
        Assert.Equal("Voter", response.Role);
    }

    [Theory]
    [InlineData("")]
    [InlineData("  ")]
    [InlineData("ab")]
    public async Task Register_UsernameTooShort_ReturnsBadRequest(string username)
    {
        await using var db = CreateDbContext();
        var controller = new AuthController(db, CreateJwtService());

        var actionResult = await controller.Register(new RegisterRequest(username, "secret123", "Creator"));

        Assert.IsType<BadRequestObjectResult>(actionResult.Result);
    }

    [Theory]
    [InlineData("")]
    [InlineData("12345")]
    public async Task Register_PasswordTooShort_ReturnsBadRequest(string password)
    {
        await using var db = CreateDbContext();
        var controller = new AuthController(db, CreateJwtService());

        var actionResult = await controller.Register(new RegisterRequest("student03", password, "Creator"));

        Assert.IsType<BadRequestObjectResult>(actionResult.Result);
    }

    [Theory]
    [InlineData("Admin")]
    [InlineData("admin")]
    [InlineData("SuperAdmin")]
    public async Task Register_InvalidRole_ReturnsBadRequest(string role)
    {
        await using var db = CreateDbContext();
        var controller = new AuthController(db, CreateJwtService());

        var actionResult = await controller.Register(new RegisterRequest("student04", "secret123", role));

        Assert.IsType<BadRequestObjectResult>(actionResult.Result);
    }

    [Fact]
    public async Task Register_DuplicateUsernameCaseInsensitive_ReturnsConflict()
    {
        await using var db = CreateDbContext();
        var controller = new AuthController(db, CreateJwtService());

        await controller.Register(new RegisterRequest("Student01", "secret123", "Creator"));
        var duplicate = await controller.Register(new RegisterRequest("student01", "otherpass", "Voter"));

        Assert.IsType<ConflictObjectResult>(duplicate.Result);
        Assert.Equal(1, await db.Users.CountAsync());
    }

    [Fact]
    public async Task Login_ValidCredentials_ReturnsOkWithJwt()
    {
        await using var db = CreateDbContext();
        var controller = new AuthController(db, CreateJwtService());
        db.Users.Add(new User
        {
            Username = "AdminUser",
            PasswordHash = PasswordHelper.Hash("admin123"),
            Role = "Admin"
        });
        await db.SaveChangesAsync();

        var actionResult = await controller.Login(new LoginRequest("adminuser", "admin123"));

        var ok = Assert.IsType<OkObjectResult>(actionResult.Result);
        var response = Assert.IsType<AuthResponse>(ok.Value);
        Assert.Equal("AdminUser", response.Username);
        Assert.Equal("Admin", response.Role);
        Assert.False(string.IsNullOrWhiteSpace(response.Token));
    }

    [Fact]
    public async Task Login_WrongPassword_ReturnsUnauthorized()
    {
        await using var db = CreateDbContext();
        var controller = new AuthController(db, CreateJwtService());
        await controller.Register(new RegisterRequest("student05", "correct123", "Voter"));

        var actionResult = await controller.Login(new LoginRequest("student05", "wrong123"));

        Assert.IsType<UnauthorizedObjectResult>(actionResult.Result);
    }

    [Fact]
    public async Task Login_NonExistingUser_ReturnsUnauthorized()
    {
        await using var db = CreateDbContext();
        var controller = new AuthController(db, CreateJwtService());

        var actionResult = await controller.Login(new LoginRequest("ghost_user", "secret123"));

        Assert.IsType<UnauthorizedObjectResult>(actionResult.Result);
    }

    [Theory]
    [InlineData("", "secret123")]
    [InlineData("   ", "secret123")]
    [InlineData("student01", "")]
    public async Task Login_MissingUsernameOrPassword_ReturnsBadRequest(string username, string password)
    {
        await using var db = CreateDbContext();
        var controller = new AuthController(db, CreateJwtService());

        var actionResult = await controller.Login(new LoginRequest(username, password));

        Assert.IsType<BadRequestObjectResult>(actionResult.Result);
    }
}
