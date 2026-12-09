namespace IdentityService.Models;

public class User
{
    public int Id { get; set; }
    public string Username { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;

    // Theo docs/API-CONTRACTS.md: "Creator" | "Voter" | "Admin"
    public string Role { get; set; } = "Voter";

    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}