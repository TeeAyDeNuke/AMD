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


/// <summary>Một người đã vote trong survey (dùng cho GET /api/votes/survey/{id}/voters).</summary>
public record SurveyVoterResponse(
    string VoterId,
    string? VoterName,
    List<int> OptionIds,
    DateTime SubmittedAt
);