using Microsoft.EntityFrameworkCore;
using VoteService.Models;

namespace VoteService.Data;

public class VoteDbContext : DbContext
{
    public VoteDbContext(DbContextOptions<VoteDbContext> options) : base(options) { }

    public DbSet<Vote> Votes => Set<Vote>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        var vote = modelBuilder.Entity<Vote>();

        vote.Property(v => v.VoterId)
            .IsRequired()
            .HasMaxLength(128);

        vote.HasIndex(v => v.SurveyId);

        // Một người không thể chọn cùng một đáp án hai lần trong một survey.
        vote.HasIndex(v => new { v.SurveyId, v.VoterId, v.OptionId })
            .IsUnique();
    }
}
