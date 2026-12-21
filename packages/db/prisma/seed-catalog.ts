import { CourseStatus, PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const topics: [string, string, string, number][] = [
  ["Python for Beginners", "Programming", "Learn Python from scratch with hands-on exercises.", 0],
  ["Web Development Bootcamp", "Programming", "HTML, CSS, JavaScript and React in one course.", 49900],
  ["Data Analysis with SQL", "Data", "Query, join and aggregate data with PostgreSQL.", 29900],
  ["Machine Learning Basics", "Data", "Core ML concepts with practical examples.", 59900],
  ["Intro to DevOps", "Cloud", "CI/CD, containers and infrastructure as code.", 39900],
  ["AWS Cloud Practitioner", "Cloud", "Prepare for the AWS fundamentals certification.", 34900],
  ["UI/UX Design Fundamentals", "Design", "Design thinking, wireframes and prototyping.", 24900],
  ["Digital Marketing 101", "Business", "SEO, content and social media basics.", 19900],
];

async function main() {
  const inst = await prisma.user.findUniqueOrThrow({ where: { email: "instructor@lms.test" } });
  for (const [title, category, description, price] of topics) {
    const exists = await prisma.course.findFirst({ where: { title, instructorId: inst.id } });
    if (!exists) {
      await prisma.course.create({
        data: { title, category, description, price, instructorId: inst.id, status: CourseStatus.PUBLISHED },
      });
    }
  }
  console.log("Catalog seeded:", topics.length, "courses");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());