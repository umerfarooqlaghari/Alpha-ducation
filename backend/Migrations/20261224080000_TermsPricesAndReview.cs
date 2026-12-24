using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace AlphaDucation.Api.Migrations
{
    /// <inheritdoc />
    public partial class TermsPricesAndReview : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<int>(
                name: "PriceCents",
                table: "Courses",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<string>(
                name: "Review",
                table: "Courses",
                type: "character varying(16)",
                maxLength: 16,
                nullable: false,
                defaultValue: "Draft");

            migrationBuilder.AddColumn<string>(
                name: "ReviewNote",
                table: "Courses",
                type: "character varying(1000)",
                maxLength: 1000,
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "SubmittedAtUtc",
                table: "Courses",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<DateTime>(
                name: "TermsAcceptedAtUtc",
                table: "InstructorProfiles",
                type: "timestamp with time zone",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "TermsVersion",
                table: "InstructorProfiles",
                type: "character varying(20)",
                maxLength: 20,
                nullable: true);

            migrationBuilder.CreateTable(
                name: "CourseReleases",
                columns: table => new
                {
                    CourseId = table.Column<Guid>(type: "uuid", nullable: false),
                    Title = table.Column<string>(type: "character varying(150)", maxLength: 150, nullable: false),
                    Description = table.Column<string>(type: "character varying(2000)", maxLength: 2000, nullable: false),
                    Category = table.Column<string>(type: "character varying(40)", maxLength: 40, nullable: false),
                    PriceCents = table.Column<int>(type: "integer", nullable: false),
                    LectureCount = table.Column<int>(type: "integer", nullable: false),
                    Lectures = table.Column<string>(type: "jsonb", nullable: false),
                    ApprovedAtUtc = table.Column<DateTime>(type: "timestamp with time zone", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_CourseReleases", x => x.CourseId);
                    table.ForeignKey(
                        name: "FK_CourseReleases_Courses_CourseId",
                        column: x => x.CourseId,
                        principalTable: "Courses",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "CourseReleases");

            migrationBuilder.DropColumn(
                name: "PriceCents",
                table: "Courses");

            migrationBuilder.DropColumn(
                name: "Review",
                table: "Courses");

            migrationBuilder.DropColumn(
                name: "ReviewNote",
                table: "Courses");

            migrationBuilder.DropColumn(
                name: "SubmittedAtUtc",
                table: "Courses");

            migrationBuilder.DropColumn(
                name: "TermsAcceptedAtUtc",
                table: "InstructorProfiles");

            migrationBuilder.DropColumn(
                name: "TermsVersion",
                table: "InstructorProfiles");
        }
    }
}
