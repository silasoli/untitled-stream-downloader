// Matched as text: the URL class would quietly fix what has to be refused, such
// as "..", backslashes and credentials.
const PROJECT_URL =
  /^(https:\/\/untitled\.stream\/library\/project\/([\w-]+))\/?(?:[?#].*)?$/;

export interface ProjectUrl {
  id: string;
  url: string;
}

export function parseProjectUrl(text: string): ProjectUrl | null {
  const match = PROJECT_URL.exec(text.trim());
  return match && { id: match[2], url: match[1] };
}
