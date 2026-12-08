using Microsoft.EntityFrameworkCore;
using VoteService.Data;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection") ?? "Data Source=storage/vote.db";
builder.Services.AddDbContext<VoteDbContext>(options => options.UseSqlite(connectionString));

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

var app = builder.Build();

// Tự tạo thư mục lưu SQLite và khởi tạo bảng khi chạy trên Windows hoặc Linux/Docker
Directory.CreateDirectory("storage");
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<VoteDbContext>();
    db.Database.EnsureCreated();
}

app.UseSwagger();
app.UseSwaggerUI();

app.UseCors();
app.MapGet("/health", () => Results.Ok(new { status = "ok", service = "VoteService" }));
app.MapControllers();

app.Run();
