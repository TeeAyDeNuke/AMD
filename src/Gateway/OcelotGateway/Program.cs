using System.Text;
using Microsoft.IdentityModel.Tokens;
using Ocelot.Cache.CacheManager;
using Ocelot.DependencyInjection;
using Ocelot.Middleware;
using Ocelot.Provider.Polly;

var builder = WebApplication.CreateBuilder(args);

builder.Configuration
    .AddJsonFile("ocelot.json", optional: false, reloadOnChange: true)
    .AddJsonFile($"ocelot.{builder.Environment.EnvironmentName}.json", optional: true, reloadOnChange: true);

// JWT: Gateway kiểm tra token do IdentityService cấp (route có AuthenticationOptions "Bearer" trong ocelot*.json)
var jwt = builder.Configuration.GetSection("Jwt");
builder.Services.AddAuthentication()
    .AddJwtBearer("Bearer", options =>
    {
        options.MapInboundClaims = false; // giữ nguyên tên claim "sub", "role" để chuyển xuống service qua header
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidIssuer = jwt["Issuer"],
            ValidateAudience = true,
            ValidAudience = jwt["Audience"],
            ValidateIssuerSigningKey = true,
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwt["Secret"]!)),
            ValidateLifetime = true
        };
    });

builder.Services
    .AddOcelot(builder.Configuration)
    .AddCacheManager(x => x.WithDictionaryHandle())
    .AddPolly(); // QoS: circuit breaker + timeout (QoSOptions trong ocelot*.json)

builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
        policy.AllowAnyOrigin().AllowAnyHeader().AllowAnyMethod());
});

var app = builder.Build();

app.UseCors();
app.UseDefaultFiles();
app.UseStaticFiles();

app.MapGet("/health", () => Results.Ok(new
{
    status = "ok",
    service = "OcelotGateway",
    environment = app.Environment.EnvironmentName,
    // Commit SHA duoc CI gan vao image (build-arg GIT_SHA); job smoke-test dung de xac nhan server da tu cap nhat
    version = Environment.GetEnvironmentVariable("APP_VERSION") ?? "dev"
}));

// Chỉ định tuyến các request /gateway/* qua Ocelot để không ảnh hưởng giao diện Frontend tĩnh ở /
app.MapWhen(ctx => ctx.Request.Path.StartsWithSegments("/gateway"), branch =>
{
    branch.UseOcelot().Wait();
});

// Frontend Vue (SPA) build vao wwwroot/app: moi duong dan /app/... khong phai file tinh se tra ve app/index.html
// de Vue Router xu ly (vd. tai lai trang /app/s/12). Khi chuyen han sang Vue o "/", doi thanh MapFallbackToFile("index.html").
app.MapFallbackToFile("/app/{*path:nonfile}", "app/index.html");

app.Run();
