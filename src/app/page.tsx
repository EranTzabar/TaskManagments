import LoginPage from "@/components/auth/LoginPage";
import EmptyProjectsPage from "@/components/layout/EmptyProjectsPage";
import TaskTracker from "@/components/tasks/TaskTracker";
import { ACTIVE_PROJECT_COOKIE } from "@/lib/activeProject";
import { getAuthenticatedUserFromCookies } from "@/lib/auth";
import { getProjectsForUser } from "@/lib/projectAccess";
import { resolveActiveProjectId } from "@/lib/projects";
import { getBoardNotes } from "@/lib/boardNotes";
import { countRoadmaps } from "@/lib/roadmaps";
import { getTasks } from "@/lib/tasks";
import { getSessionUser } from "@/lib/users";
import { Project, Task } from "@/lib/types";
import { cookies } from "next/headers";

export const dynamic = "force-dynamic";

export default async function Home({
  searchParams,
}: {
  searchParams?: { project?: string };
}) {
  const user = await getAuthenticatedUserFromCookies();

  if (!user) {
    return <LoginPage />;
  }

  let projects: Project[] = [];

  try {
    projects = await getProjectsForUser(user);
  } catch (error) {
    console.error("Failed to load projects:", error);
  }

  const sessionUser = await getSessionUser(user);

  if (projects.length === 0) {
    return <EmptyProjectsPage user={sessionUser} />;
  }

  const activeProjectId = resolveActiveProjectId(
    projects,
    searchParams?.project ?? cookies().get(ACTIVE_PROJECT_COOKIE)?.value
  );

  if (activeProjectId == null) {
    return <EmptyProjectsPage user={sessionUser} />;
  }

  let tasks: Task[] = [];
  let boardNotesCount = 0;
  let roadmapsCount = 0;

  try {
    [tasks, boardNotesCount, roadmapsCount] = await Promise.all([
      getTasks(activeProjectId),
      getBoardNotes(activeProjectId).then((notes) => notes.length),
      countRoadmaps(activeProjectId),
    ]);
  } catch (error) {
    console.error("Failed to load initial tasks:", error);
  }

  return (
    <TaskTracker
      initialTasks={tasks}
      initialProjects={projects}
      activeProjectId={activeProjectId}
      initialBoardNotesCount={boardNotesCount}
      initialRoadmapsCount={roadmapsCount}
      user={sessionUser}
    />
  );
}
