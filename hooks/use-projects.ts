import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { getJson, postJson } from "@/lib/api-client";
import type { YouTubeVisibility } from "@/lib/publishing-details";

export type ProjectListItem = {
  id: string;
  title: string;
  status: string;
  deadline: string | null;
  updatedAt: string;
  owner: { name: string; image?: string | null };
  editor: { name: string; image?: string | null } | null;
  _count: { videos: number; comments: number };
};

export type CreatedProject = {
  id: string;
  title: string;
  description: string | null;
  status: string;
  deadline: string | null;
  updatedAt: string;
};

export type CreateProjectInput = {
  title: string;
  description?: string;
  deadline?: string;
};

export type ReviewProjectInput = {
  approved: boolean;
  note?: string;
  videoId: string;
};

export type DownloadVideoInput = {
  videoId: string;
  projectId?: string;
};

type DownloadVideoResponse = {
  url: string;
  method: string;
  expiresAt: string;
  fileName: string;
  mimeType: string;
};

function fetchProjects(): Promise<ProjectListItem[]> {
  return getJson<ProjectListItem[]>("/api/projects");
}

export function useProjects(initialData?: ProjectListItem[]) {
  return useQuery({
    queryKey: ["projects"],
    queryFn: fetchProjects,
    initialData,
    initialDataUpdatedAt: initialData ? 0 : undefined,
  });
}

export function useCreateProject() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateProjectInput) =>
      postJson<CreatedProject>("/api/projects", data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
    },
  });
}

export function useInviteEditor(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      postJson<{
        status: "pending";
        url: string;
      }>(`/api/projects/${projectId}/invite`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["project", projectId] });
    },
  });
}

export function useReviewProject(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: ReviewProjectInput) =>
      postJson(`/api/projects/${projectId}/review`, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["project", projectId] });
    },
  });
}

export function usePublishProject(projectId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (visibility: YouTubeVisibility) =>
      postJson(`/api/projects/${projectId}/publish`, { visibility }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["projects"] });
      queryClient.invalidateQueries({ queryKey: ["project", projectId] });
    },
  });
}

export function useDownloadVideo() {
  return useMutation({
    mutationFn: ({ videoId, projectId }: DownloadVideoInput) => {
      const query = projectId
        ? `?projectId=${encodeURIComponent(projectId)}`
        : "";
      return getJson<DownloadVideoResponse>(
        `/api/videos/${videoId}/download${query}`,
        { headers: { Accept: "application/json" } },
      );
    },
  });
}
