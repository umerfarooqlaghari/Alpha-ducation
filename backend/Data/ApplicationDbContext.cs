using AlphaDucation.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace AlphaDucation.Api.Data;

public class ApplicationDbContext : IdentityDbContext<ApplicationUser>
{
    public ApplicationDbContext(DbContextOptions<ApplicationDbContext> options)
        : base(options)
    {
    }

    public DbSet<InstructorProfile> InstructorProfiles => Set<InstructorProfile>();
    public DbSet<Course> Courses => Set<Course>();
    public DbSet<Lecture> Lectures => Set<Lecture>();

    protected override void OnModelCreating(ModelBuilder builder)
    {
        base.OnModelCreating(builder);

        builder.Entity<ApplicationUser>(entity =>
        {
            entity.Property(u => u.FullName).HasMaxLength(200);
        });

        builder.Entity<InstructorProfile>()
            .HasOne(p => p.User)
            .WithOne()
            .HasForeignKey<InstructorProfile>(p => p.UserId);

        // Deleting an account must not silently take its courses with it.
        builder.Entity<Course>()
            .HasOne(c => c.Instructor)
            .WithMany()
            .HasForeignKey(c => c.InstructorId)
            .OnDelete(DeleteBehavior.Restrict);

        // Fixed values, so that later migrations don't see this row as changed.
        builder.Entity<IdentityRole>().HasData(new IdentityRole
        {
            Id = "instructor",
            Name = InstructorProfile.Role,
            NormalizedName = InstructorProfile.Role.ToUpperInvariant(),
            ConcurrencyStamp = "instructor"
        });
    }
}
