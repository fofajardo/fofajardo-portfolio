import { fetchPostsMap, fetchPosts } from "#lib/dataService.js";
import type { LayoutLoad } from "./$types";

export const load: LayoutLoad = async ({ params }) => {
  return {
    posts: await fetchPosts(params?.tag),
    postsMap: await fetchPostsMap(params?.tag),
    title: "Blog",
    description: "Francis Dominic Fajardo's Blog",
    ogType: "website"
  };
};
