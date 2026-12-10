// IdentityService — khung sườn ban đầu (Thành viên C phụ trách).
// TODO (C): thêm IdentityDbContext (SQLite storage/identity.db), AuthController (register/login), cấp JWT.
using IdentityService.Data;
using IdentityService.Services;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var connectionString = builder.Configuration.GetConnectionString("DefaultConnection")
    ?? "Data Source=storage/identity.db";
builder.Services.AddDbContext<IdentityDbContext>(options =>
    options.UseSqlite(connectionString));

builder.Services.AddSingleton<JwtTokenService>();

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

var app = builder.Build();

Directory.CreateDirectory("storage");
using (var scope = app.Services.CreateScope())
{
    var db = scope.ServiceProvider.GetRequiredService<IdentityDbContext>();
    db.Database.EnsureCreated();
}

app.UseSwagger();
app.UseSwaggerUI();

app.UseCors();
app.MapGet("/health", () => Results.Ok(new { status = "ok", service = "IdentityService" }));
app.MapControllers();

app.Run();