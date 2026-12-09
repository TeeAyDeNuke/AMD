namespace IdentityService.DTOs;

public record RegisterRequest(string Username, string Password, string? Role);

public record LoginRequest(string Username, string Password);

public record AuthResponse(
    string Token,
    DateTime ExpiresAt,
    string UserId,
    string Username,
    string Role
);