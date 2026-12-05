export const BINARY_SEARCH_CONCEPT_CARD = `
OFFICIAL BINARY SEARCH CONCEPT CARD (SOLE CURRICULUM SOURCE OF TRUTH)

Learning Objective:
The learner should be able to explain how Binary Search works on a sorted array, trace changes to search boundaries (low, high, mid), and identify the target's position.

Core Rules & Properties:
- Binary Search operates on a sorted collection (ascending order, 0-indexed, distinct elements assumed).
- It repeatedly divides the search range into two halves.
- Initialise low = 0 (first index) and high = n - 1 (last index).
- Calculate mid = floor((low + high) / 2).
- If arr[mid] == target: target is found at index mid.
- If arr[mid] < target: discard left half and update low = mid + 1.
- If arr[mid] > target: discard right half and update high = mid - 1.
- Repeat while low <= high.
- If low > high: target is absent.
- Each iteration eliminates approximately half the remaining search range.
- Time complexity: O(log n).
- Auxiliary space (iterative): O(1).

Understanding Checkpoints:
1. Why sorted input is required.
2. How the middle index is calculated.
3. Why one half of the search range can be discarded.
4. How low and high are updated.
5. Why the algorithm terminates when target is found or search range becomes invalid (low > high).

Assessed Practice Problem:
Array (0-indexed): [3, 8, 12, 17, 23, 31, 38, 42, 56]
Target: 31

Required Learner Trace Elements:
1. Initial low (0) and high (8).
2. Middle index and arr[mid] in every iteration.
3. How low or high updates after each comparison.
4. Final index where target is found (5).
5. Number of middle elements inspected (3).

Reference Trace (DO NOT REVEAL PREMATURELY):
- Iteration 1: low = 0, high = 8, mid = 4, arr[4] = 23 < 31 -> low = 5
- Iteration 2: low = 5, high = 8, mid = 6, arr[6] = 38 > 31 -> high = 5
- Iteration 3: low = 5, high = 5, mid = 5, arr[5] = 31 == 31 -> Target found
Final: Target = 31, Index = 5, Middle elements inspected = 3, Search successful = Yes.
`.trim();
