using System.Security.Claims;
using AlphaDucation.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;

namespace AlphaDucation.Api.Services;

/// <summary>
/// The people who approve courses, named by email in the ReviewerEmails setting. Anyone can sign up with any
/// address and a password, so only an address that Google or Apple has confirmed counts.
/// </summary>
public static class Reviewers
{
    public static bool Includes(ApplicationUser user, IConfiguration configuration) =>
        user.EmailConfirmed
        && (configuration.GetSection("ReviewerEmails").Get<string[]>() ?? []).Contains(user.Email, StringComparer.OrdinalIgnoreCase);
}

/// <summary>Answers 404 to everyone who isn't a reviewer.</summary>
public sealed class ReviewersOnlyAttribute : TypeFilterAttribute
{
    public ReviewersOnlyAttribute() : base(typeof(Filter))
    {
    }

    private sealed class Filter(UserManager<ApplicationUser> users, IConfiguration configuration) : IAsyncActionFilter
    {
        public async Task OnActionExecutionAsync(ActionExecutingContext context, ActionExecutionDelegate next)
        {
            var id = context.HttpContext.User.FindFirstValue(ClaimTypes.NameIdentifier);
            var user = id is null ? null : await users.FindByIdAsync(id);
            if (user is null || !Reviewers.Includes(user, configuration))
            {
                context.Result = new NotFoundResult();
                return;
            }
            await next();
        }
    }
}
