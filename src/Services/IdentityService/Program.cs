// IdentityService — khung sườn ban đầu (Thành viên C phụ trách).
// TODO (C): thêm IdentityDbContext (SQLite storage/identity.db), AuthController (register/login), cấp JWT.
var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers();
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen();

var app = builder.Build();

// Tạo thư mục lưu SQLite giống PollService/VoteService
Directory.CreateDirectory("storage");

app.UseSwagger();
app.UseSwaggerUI();

app.MapGet("/health", () => Results.Ok(new { status = "ok", service = "IdentityService" }));
app.MapControllers();

app.Run();
