"use client";

import Link from "next/link";
import {
  Button,
  Column,
  Grid,
  Header,
  HeaderGlobalBar,
  HeaderMenuItem,
  HeaderName,
  HeaderNavigation,
  Stack,
  Tag,
  Theme,
  Tile,
} from "@carbon/react";
import {
  ArrowRight,
  Calendar,
  Chat,
  CheckmarkOutline,
  Document,
  Education,
  Login,
  Notification,
  Result,
  Time,
  UserAvatar,
  UserMultiple,
} from "@carbon/icons-react";

const portals = [
  {
    icon: Education,
    title: "Teacher Portal",
    text: "Create classes, add students, mark attendance, enter and publish marks, share study materials, post announcements and assignments, manage the academic calendar, and reply to parents — all from one dashboard.",
    points: ["Attendance & marks management", "Announcements, assignments & materials", "Parent chatbox inbox"],
  },
  {
    icon: UserAvatar,
    title: "Student Portal",
    text: "Students see exactly what their teachers publish: their attendance against the school requirement, published results with a downloadable report card, timetable, study materials, and notifications that matter.",
    points: ["Attendance report & published marks", "Timetable, materials & notifications", "Report card PDF download"],
  },
  {
    icon: UserMultiple,
    title: "Parent Portal",
    text: "Parents follow their child's progress without chasing the school: ward attendance, marks and progress insights, and a direct, private chatbox with teachers about their child.",
    points: ["Ward attendance & progress", "Strongest / weakest subject insights", "Direct teacher chatbox"],
  },
];

const modules = [
  { icon: CheckmarkOutline, title: "Attendance", text: "Teachers mark it once; students and parents see the same record, with monthly breakdowns and threshold alerts." },
  { icon: Result, title: "Marks & Results", text: "Assessment entry, publishing controls, class statistics, and PDF report cards. Students and parents only ever see published results." },
  { icon: Notification, title: "Notifications", text: "Announcements, assignments, calendar events, published results and low-attendance alerts in one student inbox." },
  { icon: Time, title: "Timetable", text: "The weekly class schedule with day filters, CSV export and print — no more hunting for the right period." },
  { icon: Document, title: "Study Materials", text: "Teachers upload and publish notes; students browse and download only what is published for them." },
  { icon: Chat, title: "Parent–Teacher Chatbox", text: "A private conversation per child between parent and teacher — authenticated, participant-only, no impersonation." },
  { icon: Calendar, title: "Academic Calendar", text: "School events and holidays with visibility controls, feeding straight into student notifications." },
  { icon: Education, title: "Teacher Hub", text: "Announcements, assignments and submissions managed in one place for every class a teacher handles." },
];

const stack = ["Next.js", "IBM Carbon Design System", "FastAPI", "Supabase", "Vercel", "Render"];

export default function HomePage() {
  return (
    <Theme theme="g10">
      <div style={{ minHeight: "100vh", backgroundColor: "var(--cds-background)" }}>
        <Header aria-label="Proxima Class ERP">
          <HeaderName as={Link} href="/" prefix="Proxima">
            Class ERP
          </HeaderName>
          <HeaderNavigation aria-label="Home navigation">
            <HeaderMenuItem href="#about">About</HeaderMenuItem>
            <HeaderMenuItem href="#portals">Portals</HeaderMenuItem>
            <HeaderMenuItem href="#modules">Modules</HeaderMenuItem>
            <HeaderMenuItem href="#built-by">Built by</HeaderMenuItem>
          </HeaderNavigation>
          <HeaderGlobalBar>
            <Button kind="primary" size="sm" renderIcon={Login} href="/login" style={{ alignSelf: "center", marginRight: "1rem" }}>
              Sign in
            </Button>
          </HeaderGlobalBar>
        </Header>

        <main style={{ paddingTop: "3rem" }}>
          <section style={{ backgroundColor: "#161616", color: "#f4f4f4", padding: "5rem 0 4.5rem" }}>
            <Grid>
              <Column lg={10} md={8} sm={4}>
                <Stack gap={5}>
                  <div>
                    <Tag type="blue" size="md">A Proxima student project · Guided by IBM faculty</Tag>
                  </div>
                  <h1 style={{ fontSize: "clamp(2.25rem, 5vw, 3.75rem)", fontWeight: 300, lineHeight: 1.12, margin: 0 }}>
                    One ERP for the whole classroom —{" "}
                    <strong style={{ fontWeight: 600 }}>teachers, students and parents</strong>, finally on the same page.
                  </h1>
                  <p style={{ fontSize: "1.125rem", lineHeight: 1.6, color: "#c6c6c6", maxWidth: "42rem", margin: 0 }}>
                    Proxima Class ERP replaces scattered registers, spreadsheets and message threads with a single
                    system: teachers enter attendance, marks, materials and announcements once, and students and
                    parents instantly see their own secure, personal view of the same data.
                  </p>
                  <div style={{ display: "flex", gap: "1rem", flexWrap: "wrap" }}>
                    <Button kind="primary" size="lg" renderIcon={ArrowRight} href="/login">
                      Sign in to your portal
                    </Button>
                    <Button kind="tertiary" size="lg" href="#portals">
                      Explore the portals
                    </Button>
                  </div>
                </Stack>
              </Column>
            </Grid>
          </section>

          <section id="about" style={{ padding: "4rem 0 1rem" }}>
            <Grid>
              <Column lg={16} md={8} sm={4}>
                <Stack gap={4}>
                  <p style={{ fontSize: "0.75rem", fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#0f62fe", margin: 0 }}>
                    About the project
                  </p>
                  <h2 style={{ fontSize: "2rem", fontWeight: 400, margin: 0 }}>Built to fix how a class actually runs</h2>
                  <p style={{ fontSize: "1rem", lineHeight: 1.7, color: "var(--cds-text-secondary)", maxWidth: "52rem", margin: 0 }}>
                    Every school day generates the same questions: Was my child present? What did they score? What
                    is tomorrow&apos;s timetable? Where are the notes? Proxima Class ERP answers all of them from one
                    source of truth. The teacher side is the write side — attendance, marks, materials, calendar and
                    announcements are entered once. The student and parent portals are authenticated read views over
                    that same data, so nobody sees anyone else&apos;s records, and unpublished marks stay unpublished
                    until a teacher releases them.
                  </p>
                </Stack>
              </Column>
            </Grid>
          </section>

          <section id="portals" style={{ padding: "3rem 0 1rem" }}>
            <Grid>
              <Column lg={16} md={8} sm={4}>
                <h2 style={{ fontSize: "2rem", fontWeight: 400, margin: "0 0 1.5rem" }}>Three portals, one flow</h2>
              </Column>
              {portals.map((portal) => (
                <Column key={portal.title} lg={5} md={4} sm={4} style={{ marginBottom: "1rem" }}>
                  <Tile style={{ padding: "1.75rem", height: "100%", backgroundColor: "#ffffff" }}>
                    <Stack gap={4}>
                      <portal.icon size={32} />
                      <h3 style={{ fontSize: "1.25rem", fontWeight: 600, margin: 0 }}>{portal.title}</h3>
                      <p style={{ lineHeight: 1.6, color: "var(--cds-text-secondary)", margin: 0 }}>{portal.text}</p>
                      <ul style={{ margin: 0, paddingLeft: "1.1rem", lineHeight: 1.9 }}>
                        {portal.points.map((point) => (
                          <li key={point}>{point}</li>
                        ))}
                      </ul>
                    </Stack>
                  </Tile>
                </Column>
              ))}
            </Grid>
          </section>

          <section id="modules" style={{ padding: "3rem 0 1rem" }}>
            <Grid>
              <Column lg={16} md={8} sm={4}>
                <h2 style={{ fontSize: "2rem", fontWeight: 400, margin: "0 0 1.5rem" }}>Modules</h2>
              </Column>
              {modules.map((mod) => (
                <Column key={mod.title} lg={4} md={4} sm={4} style={{ marginBottom: "1rem" }}>
                  <Tile style={{ padding: "1.5rem", height: "100%", backgroundColor: "#ffffff" }}>
                    <Stack gap={3}>
                      <mod.icon size={24} />
                      <h3 style={{ fontSize: "1rem", fontWeight: 600, margin: 0 }}>{mod.title}</h3>
                      <p style={{ fontSize: "0.875rem", lineHeight: 1.6, color: "var(--cds-text-secondary)", margin: 0 }}>{mod.text}</p>
                    </Stack>
                  </Tile>
                </Column>
              ))}
            </Grid>
          </section>

          <section id="built-by" style={{ padding: "3rem 0 4rem" }}>
            <Grid>
              <Column lg={10} md={8} sm={4}>
                <Tile style={{ padding: "2.5rem", backgroundColor: "#ffffff" }}>
                  <Stack gap={4}>
                    <p style={{ fontSize: "0.75rem", fontWeight: 600, letterSpacing: "0.08em", textTransform: "uppercase", color: "#0f62fe", margin: 0 }}>
                      Built by
                    </p>
                    <h2 style={{ fontSize: "1.75rem", fontWeight: 400, margin: 0 }}>
                      Made by Proxima students, guided by IBM faculty
                    </h2>
                    <p style={{ lineHeight: 1.7, color: "var(--cds-text-secondary)", margin: 0 }}>
                      Proxima Class ERP is a student-built project: Proxima students designed and developed every
                      module — from attendance and marks to notifications, timetable and the parent–teacher chatbox —
                      under the guidance of IBM faculty, and built the interface with IBM&apos;s Carbon Design System.
                      Each module was developed as its own feature, reviewed, and integrated into the unified
                      teacher–student–parent flow you see here.
                    </p>
                    <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
                      {stack.map((tech) => (
                        <Tag key={tech} type="cool-gray" size="md">
                          {tech}
                        </Tag>
                      ))}
                    </div>
                    <div>
                      <Button kind="primary" renderIcon={ArrowRight} href="/login">
                        Open your portal
                      </Button>
                    </div>
                  </Stack>
                </Tile>
              </Column>
            </Grid>
          </section>

          <footer style={{ backgroundColor: "#161616", color: "#c6c6c6", padding: "2rem 0" }}>
            <Grid>
              <Column lg={16} md={8} sm={4}>
                <p style={{ margin: 0, fontSize: "0.875rem", lineHeight: 1.7 }}>
                  <strong style={{ color: "#f4f4f4" }}>Proxima Class ERP</strong> — a project by Proxima students,
                  guided by IBM faculty. Teachers, students and parents sign in through one unified login.
                </p>
              </Column>
            </Grid>
          </footer>
        </main>
      </div>
    </Theme>
  );
}
