using Microsoft.EntityFrameworkCore;
using VoteService.Clients;
using VoteService.Data;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection") ?? "Data Source=storage/vote.db";
builder.Services.AddDbContext<VoteDbContext>(options => options.UseSqlite(connectionString));

// Typed HttpClient gọi PollService (địa chỉ lấy từ Services:PollService, Docker ghi đè bằng biến môi trường)
var pollServiceUrl = builder.Configuration["Services:PollService"] ?? "http://localhost:1234";
builder.Services.AddHttpClient<IPollServiceClient, PollServiceClient>(client =>
{
    client.BaseAddress = new Uri(pollServiceUrl.TrimEnd('/') + "/");
    client.Timeout = TimeSpan.FromSeconds(5);
});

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