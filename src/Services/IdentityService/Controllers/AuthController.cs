using IdentityService.Data;
using IdentityService.DTOs;
using IdentityService.Models;
using IdentityService.Services;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace IdentityService.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private static readonly string[] AllowedRoles = ["Creator", "Voter", "Admin"];

    private readonly IdentityDbContext _db;
    private readonly JwtTokenService _jwt;

    public AuthController(IdentityDbContext db, JwtTokenService jwt)
    {
        _db = db;
        _jwt = jwt;
    }

    [HttpPost("register")]
    public async Task<ActionResult<AuthResponse>> Register([FromBody] RegisterRequest request)
    {
        var username = request.Username?.Trim() ?? string.Empty;
        if (username.Length < 3)
            return BadRequest(new { message = "Tên đăng nhập cần tối thiểu 3 ký tự." });

        if (string.IsNullOrEmpty(request.Password) || request.Password.Length < 6)
            return BadRequest(new { message = "Mật khẩu cần tối thiểu 6 ký tự." });

        var role = string.IsNullOrWhiteSpace(request.Role) ? "Creator" : request.Role.Trim();
        var matchedRole = AllowedRoles.FirstOrDefault(r => string.Equals(r, role, StringComparison.OrdinalIgnoreCase));
        if (matchedRole is null)
            return BadRequest(new { message = "Role không hợp lệ (chỉ chấp nhận Creator, Voter, Admin)." });

        var exists = await _db.Users.AnyAsync(u => u.Username.ToLower() == username.ToLower());
        if (exists)
            return Conflict(new { message = "Tên đăng nhập đã tồn tại." });

        var user = new User
        {
            Username = username,
            PasswordHash = PasswordHelper.Hash(request.Password),
            Role = matchedRole,
            CreatedAt = DateTime.UtcNow
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        var (token, expiresAt) = _jwt.GenerateToken(user);
        return Created(string.Empty, new AuthResponse(token, expiresAt, user.Id.ToString(), user.Username, user.Role));
    }

    [HttpPost("login")]
    public async Task<ActionResult<AuthResponse>> Login([FromBody] LoginRequest request)
    {
        var username = request.Username?.Trim() ?? string.Empty;
        if (string.IsNullOrWhiteSpace(username) || string.IsNullOrEmpty(request.Password))
            return BadRequest(new { message = "Vui lòng nhập tên đăng nhập và mật khẩu." });

        var user = await _db.Users.FirstOrDefaultAsync(u => u.Username.ToLower() == username.ToLower());
        if (user is null || !PasswordHelper.Verify(request.Password, user.PasswordHash))
            return Unauthorized(new { message = "Sai tên đăng nhập hoặc mật khẩu." });

        var (token, expiresAt) = _jwt.GenerateToken(user);
        return Ok(new AuthResponse(token, expiresAt, user.Id.ToString(), user.Username, user.Role));
    }
}