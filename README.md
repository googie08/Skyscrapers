# [Skyscrapers](https://googie08.github.io/Skyscrapers/)

A browser-based implementation of the **Skyscrapers logic puzzle**, developed for CMSC 122 – Data Structures and Algorithms at the University of the Philippines Tacloban.

## Project Description

Skyscrapers is a logic puzzle in which the player fills an N × N grid with building heights from 1 to N. Each row and column must contain every height exactly once. Numbers placed around the edges indicate how many buildings are visible from that direction, with taller buildings blocking shorter ones.

The game uses a 2D board where each cell is represented by a building whose visual height corresponds to its value. Players can place and replace buildings, check their entries against the puzzle constraints, and request the program to solve the puzzle.

The standard implementation uses a 4 × 4 board, while the data structures and algorithms are designed around N to support different board sizes.

## Features

- **Interactive Puzzle Board** – Place and replace building heights using a palette of available values.
- **Visibility Clues** – Display clues around the board and highlight the corresponding row or column when a clue is selected.
- **Move Validation** – Prevent placements that repeat a height in the same row or column.
- **Board Checking** – Check completed boards against the visibility clues and identify incorrect rows or columns.
- **Puzzle Solver** – Request a solution based on the current board configuration.
- **Solution Comparison** – Display the user's board alongside the solved board to highlight incorrect entries and newly filled cells.
- **Undo** – Allow users to undo their previous moves.

### Solving Approach

The solver uses backtracking with precomputed valid row permutations.

For each row, it retrieves permutations that satisfy the row's left and right visibility clues and match the heights already placed by the user. It then checks whether each candidate conflicts with existing column values or makes a column's visibility clues impossible to satisfy.

If the current board cannot be completed, the solver attempts to find a solution using the original puzzle clues.

## Technologies Used
- **HTML**: Structure of the game interface
- **CSS**: Styling, building visuals, clue highlighting, and board presentation
- **JavaScript**: Puzzle logic, data structures, validation, and solving algorithm
- **GitHub Pages**: Deployment and hosting of the web application

## Running the Project Locally

1. Clone or download this repository.
2. Open the project folder.
3. Open `index.html` in a web browser to run the application.

Alternatively, open the project in Visual Studio Code and use the Live Server extension.

## Deployment

The application is hosted through GitHub Pages.

**Live Website:** https://googie08.github.io/Skyscrapers/

## Reference

The project uses the following implementation as a reference for its original backtracking approach:

LeeSinLiang. (2023). *C-Skysrcaper-Puzzle: Skyscraper puzzle solver in C*. GitHub.

https://github.com/LeeSinLiang/C-Skysrcaper-Puzzle

**License:** Apache License 2.0

The reference implementation was adapted as a basis for the project's modified data structures and solving approach. Relevant modifications and attributions are documented as part of the project.