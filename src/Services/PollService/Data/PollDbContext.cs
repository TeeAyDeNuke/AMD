using Microsoft.EntityFrameworkCore;
using PollService.Models;

namespace PollService.Data;

public class PollDbContext : DbContext
{
    public PollDbContext(DbContextOptions<PollDbContext> options) : base(options) { }

    public DbSet<Survey> Surveys => Set<Survey>();
    public DbSet<Option> Options => Set<Option>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Survey>()
            .HasMany(s => s.Options)
            .WithOne(o => o.Survey)
            .HasForeignKey(o => o.SurveyId)
            .OnDelete(DeleteBehavior.Cascade);
    }

    public static void SeedSampleData(PollDbContext db)
    {
        if (db.Surveys.Any()) return;

        db.Surveys.AddRange(
            new Survey
            {
                Title = "Hôm nay cả nhóm uống gì?",
                Description = "Chốt đơn trước 2h chiều nhé mọi người!",
                AllowMultipleChoice = false,
                CreatedAt = DateTime.UtcNow.AddHours(-2),
                Options = new List<Option>
                {
                    new() { OptionText = "Trà sữa trân châu đường đen" },
                    new() { OptionText = "Hồng trà đào cam sả" },
                    new() { OptionText = "Trà chanh giã tay" },
                    new() { OptionText = "Cà phê muối" }
                }
            },
            new Survey
            {
                Title = "Bạn thích công nghệ Frontend nào cho môn AMD201?",
                Description = "Khảo sát nhanh để nhóm chọn stack giao diện.",
                AllowMultipleChoice = true,
                CreatedAt = DateTime.UtcNow.AddHours(-1),
                Options = new List<Option>
                {
                    new() { OptionText = "React / Next.js" },
                    new() { OptionText = "Vue.js" },
                    new() { OptionText = "Angular" },
                    new() { OptionText = "HTML / CSS / JS thuần" }
                }
            }
        );

        db.SaveChanges();
    }
}
