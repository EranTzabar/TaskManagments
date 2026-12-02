import RoadmapsPage from "@/components/roadmaps/RoadmapsPage";
import { ACTIVE_PROJECT_COOKIE } from "@/lib/activeProject";
import { getAuthenticatedUserFromCookies } from "@/lib/auth";
import { getProjectsForUser, userHasProjectAccess } from "@/lib/projectAccess";
import { getProjectById, resolveActiveProjectId } from "@/lib/projects";
import { getRoadmap, getRoadmapSummaries } from "@/lib/roadmaps";
import { getSessionUser } from "@/lib/users";
import { Project, Roadmap, RoadmapSummary } from "@/lib/types";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export default async function RoadmapsRoute({
  searchParams,
}: {
  searchParams?: { project?: string; roadmap?: string };
}) {
  const user = await getAuthenticatedUserFromCookies();

  if (!user) {
    redirect("/");
  }

  let projects: Project[] = [];

  try {
    projects = await getProjectsForUser(user);
  } catch (error) {
    console.error("Failed to load projects for roadmaps page:", error);
    redirect("/");
  }

  if (projects.length === 0) {
    redirect("/");
  }

  const activeProjectId = resolveActiveProjectId(
    projects,
    searchParams?.project ?? cookies().get(ACTIVE_PROJECT_COOKIE)?.value
  );

  if (activeProjectId == null) {
    redirect("/");
  }

  const hasAccess = await userHasProjectAccess(user, activeProjectId);
  if (!hasAccess) {
    redirect("/");
  }

  let project: Project | null = null;
  let roadmaps: RoadmapSummary[] = [];
  let roadmap: Roadmap | null = null;

  try {
    [project, roadmaps] = await Promise.all([
      getProjectById(activeProjectId),
      getRoadmapSummaries(activeProjectId),
    ]);

    // Open the roadmap named in the URL, or the first one of the board.
    const requestedId = Number(searchParams?.roadmap);
    const selected =
      roadmaps.find((item) => item.roadmapId === requestedId) ?? roadmaps[0] ?? null;

    if (selected) {
      roadmap = await getRoadmap(activeProjectId, selected.roadmapId);
    }
  } catch (error) {
    console.error("Failed to load roadmaps:", error);
    redirect("/");
  }

  if (!project) {
    redirect("/");
  }

  return (
    <RoadmapsPage
      user={await getSessionUser(user)}
      project={project}
      initialRoadmaps={roadmaps}
      initialRoadmap={roadmap}
    />
  );
}
