using System.IdentityModel.Tokens.Jwt;
using System.Text;
using IdentityService.Models;
using IdentityService.Services;
using Microsoft.Extensions.Configuration;
using Microsoft.IdentityModel.Tokens;

namespace IdentityService.Tests;

public class SecurityServicesTests
{
    private const string TestSecret = "amd201-unit-test-super-secret-key-32-chars!";

    [Fact]
    public void PasswordHelper_HashAndVerify_ValidatesCorrectlyWithUniqueSalts()
    {
        var hash1 = PasswordHelper.Hash("MyPass123!");
        var hash2 = PasswordHelper.Hash("MyPass123!");

        Assert.NotEqual(hash1, hash2);
        Assert.True(PasswordHelper.Verify("MyPass123!", hash1));
        Assert.True(PasswordHelper.Verify("MyPass123!", hash2));
        Assert.False(PasswordHelper.Verify("WrongPass123!", hash1));
        Assert.False(PasswordHelper.Verify("MyPass123!", "invalid-hash-without-dot"));
    }

    [Fact]
    public void JwtTokenService_GenerateToken_ValidSignatureAndExpectedClaims()
    {
        var config = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:Issuer"] = "amd201-identity",
                ["Jwt:Audience"] = "amd201-pollsurvey",
                ["Jwt:Secret"] = TestSecret,
                ["Jwt:ExpiresMinutes"] = "45"
            })
            .Build();

        var service = new JwtTokenService(config);
        var user = new User { Id = 42, Username = "tuong", Role = "Creator" };

        var (token, expiresAt) = service.GenerateToken(user);

        Assert.InRange(expiresAt, DateTime.UtcNow.AddMinutes(43), DateTime.UtcNow.AddMinutes(46));

        var handler = new JwtSecurityTokenHandler { MapInboundClaims = false };
        var principal = handler.ValidateToken(token, new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = "amd201-identity",
            ValidateAudience = true,
            ValidAudience = "amd201-pollsurvey",
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(TestSecret)),
            ValidateLifetime = true
        }, out _);

        Assert.Equal("42", principal.FindFirst("sub")?.Value);
        Assert.Equal("tuong", principal.FindFirst("name")?.Value);
        Assert.Equal("Creator", principal.FindFirst("role")?.Value);
    }

    [Fact]
    public void JwtTokenService_MissingSecret_ThrowsInvalidOperationException()
    {
        var config = new ConfigurationBuilder().Build();
        var service = new JwtTokenService(config);
        var user = new User { Id = 1, Username = "tuong", Role = "Voter" };

        Assert.Throws<InvalidOperationException>(() => service.GenerateToken(user));
    }
}
