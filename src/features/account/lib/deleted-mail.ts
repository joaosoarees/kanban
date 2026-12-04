export type DeletedWorkspaceCounts = {
  deleted: number;
  left: number;
};

function deletedSentence(deleted: number) {
  if (deleted === 0) {
    return null;
  }
  return deleted === 1
    ? "O workspace em que só você estava foi excluído junto."
    : `Os ${deleted} workspaces em que só você estava foram excluídos junto.`;
}

function leftSentence(left: number) {
  if (left === 0) {
    return null;
  }
  return left === 1
    ? "Você saiu do workspace que tinha outras pessoas, e o que você escreveu nele continua lá."
    : `Você saiu dos ${left} workspaces que tinham outras pessoas, e o que você escreveu neles continua lá.`;
}

export function deletedWorkspacesLine({
  deleted,
  left,
}: DeletedWorkspaceCounts) {
  const sentences = [deletedSentence(deleted), leftSentence(left)].filter(
    (sentence) => sentence !== null,
  );
  if (sentences.length === 0) {
    return "Você não participava de nenhum workspace.";
  }
  return sentences.join(" ");
}
