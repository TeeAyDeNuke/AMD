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

// Routing dat SAU nhanh /gateway: neu de mac dinh (routing chay dau pipeline), fallback ben duoi se khop ca
// /gateway/... va Ocelot tra 500 cho moi request. Dat o day thi request /gateway khong di qua routing.
app.UseRouting();

// Frontend Vue 3 (SPA, khong build) nam o wwwroot: moi duong dan khong phai file tinh, khong phai /gateway hay /health
// se tra ve index.html de Vue Router xu ly (vd. tai lai trang /s/12).
app.MapFallbackToFile("index.html");

app.Run();
