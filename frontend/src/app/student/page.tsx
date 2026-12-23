"use client";

import "@carbon/styles/css/styles.css";
import Link from "next/link";
import {
  Button,
  ClickableTile,
  Column,
  Grid,
  Header,
  HeaderName,
  Tag,
} from "@carbon/react";
import { ArrowRight, Education } from "@carbon/icons-react";

export default function StudentPortalPage() {
  return (
    <div className="min-h-screen bg-[#f4f4f4]">
      <Header aria-label="Proxima Class ERP B.Tech Student Portal">
        <HeaderName href="/student" prefix="Proxima Class">
          B.Tech Student Portal
        </HeaderName>
      </Header>

      <main className="pt-16 pb-12">
        <Grid>
          <Column lg={16} md={8} sm={4} className="mb-6">
            <h1 className="text-3xl font-semibold text-[#161616]">
              B.Tech Student Dashboard
            </h1>
            <p className="mt-2 text-[#525252]">
              Access your semester-wise academic records, IA &amp; SEE marks,
              SGPA, CGPA, and official PDF reports.
            </p>
          </Column>

          <Column lg={8} md={4} sm={4}>
            <ClickableTile href="/student/marks" className="h-full">
              <div className="flex items-start justify-between">
                <div>
                  <Tag type="blue" size="sm">
                    Academics
                  </Tag>
                  <h2 className="mt-3 text-xl font-semibold text-[#161616]">
                    My Marks (Semesters 1 - 8)
                  </h2>
                  <p className="mt-2 text-sm text-[#525252]">
                    View subject-wise IA and SEE marks, credits, letter grades,
                    grade points, SGPA, CGPA, and download semester PDF reports.
                  </p>
                </div>
                <Education size={24} />
              </div>
              <div className="mt-6">
                <Button
                  as={Link}
                  href="/student/marks"
                  kind="primary"
                  renderIcon={ArrowRight}
                  size="md"
                >
                  Open My Marks
                </Button>
              </div>
            </ClickableTile>
          </Column>
        </Grid>
      </main>
    </div>
  );
}
