using Microsoft.EntityFrameworkCore;
using PollService.Data;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();
builder.Services.AddHttpClient("VoteService", client =>
{
    var voteServiceUrl = builder.Configuration["Services:VoteService"] ?? "http://localhost:5678";
    client.BaseAddress = new Uri(voteServiceUrl);
});

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection") ?? "Data Source=storage/poll.db";
builder.Services.AddDbContext<PollDbContext>(options => options.UseSqlite(connectionString));

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

var app = builder.Build();

// Tự tạo thư mục lưu SQLite và khởi tạo bảng + dữ liệu mẫu khi chạy trên Windows hoặc Linux/Docker
Directory.CreateDirectory("storage");
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<PollDbContext>();
    db.Database.EnsureCreated();
    PollDbContext.SeedSampleData(db);
}

app.UseSwagger();
app.UseSwaggerUI();

app.UseCors();
app.MapGet("/health", () => Results.Ok(new { status = "ok", service = "PollService" }));
app.MapControllers();

app.Run();
