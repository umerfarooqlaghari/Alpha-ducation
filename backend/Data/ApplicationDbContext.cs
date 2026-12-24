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
    public DbSet<CourseRelease> CourseReleases => Set<CourseRelease>();
    public DbSet<Lecture> Lectures => Set<Lecture>();
    public DbSet<Classroom> Classes => Set<Classroom>();
    public DbSet<ClassInvite> ClassInvites => Set<ClassInvite>();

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

        builder.Entity<CourseRelease>()
            .HasOne(r => r.Course)
            .WithOne(c => c.Release)
            .HasForeignKey<CourseRelease>(r => r.CourseId);

        builder.Entity<Classroom>(entity =>
        {
            entity.HasOne(c => c.Instructor).WithMany().HasForeignKey(c => c.InstructorId).OnDelete(DeleteBehavior.Restrict);
            entity.HasMany(c => c.Courses).WithMany().UsingEntity("ClassCourses");
        });

        builder.Entity<ClassInvite>(entity =>
        {
            entity.HasOne(i => i.Student).WithMany().HasForeignKey(i => i.StudentId).OnDelete(DeleteBehavior.Cascade);
            entity.HasIndex(i => i.Token).IsUnique();
            entity.HasIndex(i => new { i.ClassroomId, i.Email }).IsUnique();
            entity.HasIndex(i => new { i.ClassroomId, i.StudentId }).IsUnique();
        });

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
