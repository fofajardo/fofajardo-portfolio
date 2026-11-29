import linkData from "#content/links.json";
import tagsData from "#content/tags.json";
import experiencesData from "#content/experiences.json";

import type {
  TagsData,
  Entry,
  ExperienceEntry,
  ExperienceGroupItem,
  ExperiencesData,
  LinkData,
  ProjectEntry,
  Tag,
  BlogPostMetadata,
  BlogPost,
  PostsMap,
  GroupedProjects
} from "./lib.types";
import type { Component } from "svelte";

/******************************************************************************
 * RE-EXPORTED DATA
 */
export const { contacts, nav } = linkData as LinkData;
export const { tags } = tagsData as TagsData;
export const { experiences } = experiencesData as ExperiencesData;

/******************************************************************************
 * PROJECTS AND EXPERIENCES
 */

// Dynamically build technologies map from tags where category is technology or custom skill group
export const technologies = tags
  .filter((t) => ["technology", "ide", "tool", "graphic-design"].includes(t.category))
  .reduce(
    (acc, t) => {
      acc[t.id] = t;
      return acc;
    },
    {} as Record<string, Tag>
  );

const markdownProjects = import.meta.glob("#content/projects/*.md", { eager: true });

export function sortProjectsByDate(a: ProjectEntry, b: ProjectEntry): number {
  if (a.dateEnd === undefined && b.dateEnd === undefined) {
    return (b.dateStart || "").localeCompare(a.dateStart || "");
  }
  if (a.dateEnd === undefined) {
    return -1;
  }
  if (b.dateEnd === undefined) {
    return 1;
  }

  const dateA = a.dateEnd || a.dateStart || "";
  const dateB = b.dateEnd || b.dateStart || "";
  return dateB.localeCompare(dateA);
}

export const projects: ProjectEntry[] = Object.entries(markdownProjects)
  .map(([path, resolver]) => {
    const module = resolver as { metadata: ProjectEntry; default: Component };
    const slug = path.split("/").pop()?.replace(/\.md$/, "") || "";
    const metadata = module.metadata || {};
    return {
      ...metadata,
      tags: metadata.tags || [],
      technologies: metadata.technologies || [],
      points: metadata.points || [],
      links: metadata.links || [],
      id: slug,
      content: module.default
    } as ProjectEntry;
  })
  .sort(sortProjectsByDate);

export const projectsMap = new Map(projects.map((project) => [project.id, project]));

function groupByTag(items: Entry[]) {
  return items.reduce((acc, item) => {
    const itemTags = item.tags || [];
    for (const tag of itemTags) {
      if (!acc.has(tag)) {
        acc.set(tag, []);
      }
      acc.get(tag)!.push(item);
    }
    // Also index by technologies if it's a project
    const project = item as ProjectEntry;
    if (project.technologies) {
      for (const tech of project.technologies) {
        if (!acc.has(tech)) {
          acc.set(tech, []);
        }
        acc.get(tech)!.push(item);
      }
    }
    return acc;
  }, new Map<string, Entry[]>());
}

export const projectsByTagMap = new Map(groupByTag(projects)) as Map<string, ProjectEntry[]>;

export const experiencesByTagMap = new Map(groupByTag(experiences)) as Map<
  string,
  ExperienceEntry[]
>;

function groupByCategory(items: Tag[]) {
  return items.reduce((acc, item) => {
    if (!acc.has(item.category)) {
      acc.set(item.category, []);
    }
    acc.get(item.category)!.push(item);
    return acc;
  }, new Map<string, Tag[]>());
}

export const tagsByCategoryMap = new Map(groupByCategory(tags)) as Map<string, Tag[]>;

export function getGroupedProjects(projectsList: ProjectEntry[]): GroupedProjects[] {
  const filtered = projectsList;

  const groupsMap = new Map<string, ProjectEntry[]>();
  const ongoingList: ProjectEntry[] = [];

  for (const project of filtered) {
    if (project.dateEnd === undefined) {
      ongoingList.push(project);
    } else {
      const dateStr = project.dateEnd || project.dateStart;
      const year = dateStr ? dateStr.split("-")[0] : "Unknown";
      if (!groupsMap.has(year)) {
        groupsMap.set(year, []);
      }
      groupsMap.get(year)!.push(project);
    }
  }

  const result: GroupedProjects[] = [];
  if (ongoingList.length > 0) {
    ongoingList.sort(sortProjectsByDate);
    result.push({ heading: "Ongoing", items: ongoingList });
  }

  const sortedYears = Array.from(groupsMap.keys()).sort((a, b) => b.localeCompare(a));
  for (const year of sortedYears) {
    const list = groupsMap.get(year)!;
    list.sort(sortProjectsByDate);
    result.push({ heading: year, items: list });
  }

  return result;
}

export function getExperienceDisplayItems(list: ExperienceEntry[]): ExperienceGroupItem[] {
  const result: ExperienceGroupItem[] = [];
  const groupMap = new Map<string, ExperienceEntry[]>();

  for (const exp of list) {
    if (exp.group) {
      if (!groupMap.has(exp.group)) {
        const groupItems = [exp];
        groupMap.set(exp.group, groupItems);
        result.push({
          isGroup: true,
          group: exp.group,
          organization: exp.organization,
          locationType: exp.locationType,
          location: exp.location,
          items: groupItems
        });
      } else {
        groupMap.get(exp.group)!.push(exp);
      }
    } else {
      result.push({
        isGroup: false,
        items: [exp]
      });
    }
  }

  return result;
}

/******************************************************************************
 * BLOG POSTS
 */
const markdownPosts = Object.entries(import.meta.glob("#content/blog/*.md", { eager: true }));

let _posts: BlogPost[] | null = null;
export const fetchPosts = async function (tag?: string) {
  if (_posts && !tag) {
    return _posts;
  }

  let posts = markdownPosts
    .reduce((filtered, [path, resolver]) => {
      const module = resolver as { metadata: BlogPostMetadata; default: Component };
      const slug = path.split("/").pop()?.replace(/\.md$/, "") || "";

      const dateParts = module.metadata.date.split("-");
      const year = dateParts[0];
      const month = dateParts[1];

      const post = {
        slug,
        year,
        month,
        content: module.default,
        ...module.metadata
      } as BlogPost;

      if (!tag || (tag && post.tags?.includes(tag))) {
        filtered.push(post);
      }
      return filtered;
    }, [] as BlogPost[])
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  if (!tag) {
    _posts = posts;
  }
  return posts;
};

let _postsMap: PostsMap | null = null;
export const fetchPostsMap = async function (tag?: string) {
  if (_postsMap && !tag) {
    return _postsMap;
  }
  const posts = await fetchPosts(tag);
  let postsMap = new Map<string, Map<string, Map<string, BlogPost>>>();

  for (const post of posts) {
    const year = post.year;
    const month = post.month;

    let yearMap = postsMap.get(year);
    if (!yearMap) {
      yearMap = new Map<string, Map<string, BlogPost>>();
      postsMap.set(year, yearMap);
    }

    let monthPosts = yearMap.get(month);
    if (!monthPosts) {
      monthPosts = new Map<string, BlogPost>();
      yearMap.set(month, monthPosts);
    }

    monthPosts.set(post.slug, post);
  }

  if (!tag) {
    _postsMap = postsMap;
  }
  return postsMap;
};
