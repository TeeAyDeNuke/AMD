namespace VoteService.DTOs;

public record CastVoteRequest(
    int SurveyId,
    int? OptionId,
    List<int>? OptionIds,
    string? VoterName
);

public record OptionVoteCount(int OptionId, int Count, double Percent);

public record SurveyResultsResponse(
    int SurveyId,
    int TotalVotes,
    int TotalVoters,
    List<OptionVoteCount> Results
);
