export type DeletedWorkspaceCounts = {
  deleted: number;
  left: number;
};

export function deletedWorkspacesLine({ deleted }: DeletedWorkspaceCounts) {
  if (deleted === 0) {
    return "Você saiu dos workspaces de que participava, e o que você escreveu neles continua lá.";
  }
  const deletedSentence =
    deleted === 1
      ? "O workspace em que só você estava foi excluído junto"
      : `Os ${deleted} workspaces em que só você estava foram excluídos junto`;
  return `${deletedSentence}. Dos outros, você saiu, e o que você escreveu neles continua lá.`;
}
