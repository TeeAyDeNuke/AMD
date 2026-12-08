namespace PollService.DTOs;

public record CreateOptionRequest(string OptionText);

public record CreateSurveyRequest(
    string Title,
    string? Description,
    bool AllowMultipleChoice,
    List<CreateOptionRequest> Options
);
