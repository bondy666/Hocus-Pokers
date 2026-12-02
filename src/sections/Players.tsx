import Leaderboard from "./Leaderboard.tsx";
import Members from "./Members.tsx";

// Everyone in the club on one page: the rankings first, then a profile card
// for each player.
export default function Players() {
  return (
    <>
      <Leaderboard />
      <Members />
    </>
  );
}
