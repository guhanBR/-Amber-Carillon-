/**
 * Level definitions for Ruins Mapping – Adventure G0640
 *
 * Tile Legend:
 *  '#' : Solid Stone Wall
 *  '.' : Normal Stone Floor
 *  'S' : Start Spawn
 *  'E' : Ancient Sanctum Exit
 *  'X' : Visible Hazard (Spikes / Abyss - Red)
 *  'H' : Hidden Trap (Disguised as floor until clicked/marked or stepped on)
 *  'C' : Collapsing Floor Tile (Breaks after stepping; green mark reinforces it)
 *  'G' : Golden Relic (+100 score, +15 HP)
 *  'M' : Cartographer Scroll (+4 route markers, +75 score)
 */
(function (global) {
  "use strict";

  const LEVELS = [
    {
      id: 1,
      name: "Explore the Ruins",
      difficulty: "Beginner",
      difficultyClass: "diff-easy",
      description:
        "Learn the art of Ruins Mapping in a sunlit temple courtyard. Mark safe green routes, dodge telegraphed falling rocks, and reach the portal.",
      hint: "Tip: Left-click floor tiles to mark Safe Green Routes (+25 pts when crossed). Avoid Red spike pits and falling rock shadows!",
      timeLimit: 120,
      maxMarkers: Infinity,
      tileSize: 56,
      palette: {
        wallTop: "#4e4132",
        wallSide: "#2e251c",
        floorA: "#2a231b",
        floorB: "#251f18",
        accent: "#eab349"
      },
      tips: [
        "Move your explorer with WASD or Arrow Keys (or touch D-pad).",
        "Click floor tiles to mark Safe Routes in glowing Green before walking.",
        "Red tiles mark deadly spike pits — steer clear!",
        "Watch for pulsing red ground shadows: falling rocks crash down shortly after."
      ],
      grid: [
        "################",
        "#S..#....G.#...#",
        "###.#.##.#.#.#.#",
        "#...#..#.#...#.#",
        "#.##X#.#.###.#.#",
        "#....#....G..#.#",
        "#.####.###.###.#",
        "#....#...#.....#",
        "#G.#...#...#..E#",
        "################"
      ],
      rockSpawners: [
        { col: 2, row: 5, interval: 5.5, warningTime: 2.0, phase: 1.0 },
        { col: 7, row: 5, interval: 5.0, warningTime: 2.0, phase: 2.8 },
        { col: 12, row: 7, interval: 4.8, warningTime: 1.9, phase: 0.6 }
      ],
      movers: []
    },
    {
      id: 2,
      name: "Collapsing Ruins",
      difficulty: "Intermediate",
      difficultyClass: "diff-medium",
      description:
        "The inner chamber is unstable! Survey ahead to uncover hidden traps, reinforce cracking floors with green marks, and evade patrolling stone sentinels.",
      hint: "Tip: Click suspicious tiles ahead of you! Hidden traps turn RED when surveyed, and Green marks double the lifespan of cracked collapsing tiles.",
      timeLimit: 95,
      maxMarkers: Infinity,
      tileSize: 45,
      palette: {
        wallTop: "#463a35",
        wallSide: "#28201d",
        floorA: "#26201d",
        floorB: "#211c19",
        accent: "#f59e0b"
      },
      tips: [
        "Cracked floor tiles collapse soon after you step on them — mark them Green to reinforce them!",
        "Some normal-looking tiles hide spike traps. Click tiles to survey & reveal Red hazards safely.",
        "Time your crossings past patrolling Stone Sentinels.",
        "Timer is shorter (95s) — complete this chamber to unlock Level 3!"
      ],
      grid: [
        "####################",
        "#S..#..C.C.#...G...#",
        "###.#.##H#.#.###.#.#",
        "#...#.#..#...#...#.#",
        "#.###.#.####.#.###.#",
        "#..C..#..G.#.#..H..#",
        "#.##H####.##.###.#.#",
        "#....C...C...#...#.#",
        "###.###.##X#.#.###.#",
        "#G..#...#..#...C...#",
        "#.#...#...H..#...#E#",
        "####################"
      ],
      rockSpawners: [
        { col: 6, row: 7, interval: 4.4, warningTime: 1.7, phase: 0.8 },
        { col: 14, row: 3, interval: 4.6, warningTime: 1.7, phase: 2.3 },
        { col: 16, row: 9, interval: 4.2, warningTime: 1.6, phase: 1.4 }
      ],
      movers: [
        {
          type: "sentinel",
          x1: 2,
          y1: 7,
          x2: 11,
          y2: 7,
          speed: 2.3,
          radius: 0.34,
          phase: 0
        },
        {
          type: "sentinel",
          x1: 18,
          y1: 2,
          x2: 18,
          y2: 8,
          speed: 2.1,
          radius: 0.34,
          phase: 0.5
        }
      ]
    },
    {
      id: 3,
      name: "Final Ruins Challenge",
      difficulty: "Advanced",
      difficultyClass: "diff-hard",
      description:
        "Deep inside the Obsidian Sanctum, route-marking charges are limited. Scout carefully, dodge sweeping blade sentinels and rockfalls, and reach the final exit.",
      hint: "Tip: You only have 28 Route Markers! Save them to probe suspicious paths and reinforce collapsing bridges. Scrolls (blue) grant +4 markers!",
      timeLimit: 85,
      maxMarkers: 28,
      tileSize: 38,
      palette: {
        wallTop: "#393746",
        wallSide: "#1f1e28",
        floorA: "#1e1d26",
        floorB: "#191821",
        accent: "#38bdf8"
      },
      tips: [
        "Limited Route-Marking: You begin with 28 markers (collect Scrolls for +4 more).",
        "Use markers strategically to reveal hidden traps and reinforce collapsing platforms.",
        "Multiple moving blade sentinels patrol the sanctum corridors at higher speeds.",
        "Beat the 85s countdown to claim Grand Victory!"
      ],
      grid: [
        "########################",
        "#S..#..C.C.#...C..#...G#",
        "###.#.##H#.#.####.#.##.#",
        "#...#.#..#...#..C...#..#",
        "#.###.#.####.#.####.#.##",
        "#..H..#..G.#.#..M.#....#",
        "#.###.####.#.####.####.#",
        "#...C...C..#...C....C..#",
        "###.#.####.###.#.####..#",
        "#G..#.#..H.#...#.#..C..#",
        "#.###.#.##.#.###.#.###.#",
        "#...#...#..C...#...#...#",
        "#.X.###.#.####.###.#.H.#",
        "#.....M...#..C...G...#E#",
        "########################"
      ],
      rockSpawners: [
        { col: 5, row: 7, interval: 3.8, warningTime: 1.5, phase: 0.4 },
        { col: 15, row: 3, interval: 4.0, warningTime: 1.5, phase: 1.9 },
        { col: 12, row: 11, interval: 3.7, warningTime: 1.45, phase: 2.7 },
        { col: 22, row: 9, interval: 4.1, warningTime: 1.5, phase: 1.1 }
      ],
      movers: [
        {
          type: "blade",
          x1: 2,
          y1: 7,
          x2: 10,
          y2: 7,
          speed: 2.9,
          radius: 0.35,
          phase: 0.1
        },
        {
          type: "blade",
          x1: 3,
          y1: 13,
          x2: 9,
          y2: 13,
          speed: 2.6,
          radius: 0.35,
          phase: 0.4
        },
        {
          type: "blade",
          x1: 22,
          y1: 5,
          x2: 22,
          y2: 11,
          speed: 2.8,
          radius: 0.35,
          phase: 0.25
        }
      ]
    }
  ];

  global.RuinsLevels = LEVELS;
})(window);
