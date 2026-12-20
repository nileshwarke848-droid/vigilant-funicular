import fs from 'node:fs';
import { createClient } from '@supabase/supabase-js';

/* ------------------------------------------------------------------ *
 * Math Arena — local content seed utility.
 * Requires SEED_RESET_CONTENT=1 because curriculum rows are replaced.
 * Demo profiles are opt-in for non-production development only.
 * ------------------------------------------------------------------ */

const env = Object.fromEntries(
  fs
    .readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split('\n')
    .filter((l) => l.includes('='))
    .map((l) => {
      const i = l.indexOf('=');
      return [l.slice(0, i).trim(), l.slice(i + 1).trim().replace(/^"|"$/g, '')];
    })
);

const supabaseUrl = env.VITE_SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
if (!supabaseUrl || !serviceKey) throw new Error('Seed requires VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in .env.');
const sb = createClient(supabaseUrl, serviceKey);

const A = (key, text) => ({ key, text });
const q = (o) => ({
  difficulty: o.d,
  qtype: o.t || 'single',
  marks: o.d === 'Expert' ? 6 : o.d === 'Hard' ? 5 : 4,
  prompt: o.p,
  notation: o.n || null,
  options: o.o
    ? o.o.map((t, i) => A(String.fromCharCode(65 + i), t))
    : o.t === 'boolean'
      ? [A('A', 'True'), A('B', 'False')]
      : null,
  answer: o.a,
  tolerance: o.tol ?? 0.001,
  explanation: o.e,
  steps: o.s || null,
  mistake_tag: o.m || null,
});

const CURRICULUM = [
  {
    title: 'Number Systems',
    slug: 'number-systems',
    icon: '🔢',
    description: 'Rational numbers, irrational numbers, decimal expansions and the laws of exponents.',
    topics: [
      {
        title: 'Real Numbers & Decimal Expansions',
        slug: 'real-numbers',
        summary: 'How to tell whether a fraction terminates or repeats, and how to place every real number on the line.',
        lesson: {
          intro:
            'A rational number is any number you can write as p/q where p and q are integers and q is not zero. Its decimal expansion either stops (terminates) or falls into a repeating block. Irrational numbers such as √2 or π never terminate and never repeat. Together they fill the real number line with no gaps.',
          keyPoints: [
            'A rational number p/q (in lowest terms) has a terminating decimal expansion only when the prime factorisation of q is of the form 2ⁿ × 5ᵐ.',
            'If the denominator has any prime factor other than 2 or 5, the decimal expansion is non-terminating recurring.',
            'Every real number is either rational or irrational, and the two sets have no element in common.',
            'Irrational numbers are closed under addition with a non-zero rational only in the sense that rational + irrational is always irrational.',
          ],
          formulas: [
            'Rational number: x = p/q, p ∈ ℤ, q ∈ ℤ, q ≠ 0',
            'Terminating ⇔ q = 2ⁿ · 5ᵐ',
            '0.¯{3} = 3/9 = 1/3',
          ],
          examples: [
            {
              question: 'Show that 0.¯{6} can be written as a rational number.',
              steps: [
                'Let x = 0.666… so that 10x = 6.666…',
                'Subtract: 10x − x = 6.666… − 0.666… = 6',
                'So 9x = 6, which gives x = 6/9 = 2/3.',
              ],
            },
            {
              question: 'Does 13/3125 have a terminating decimal expansion?',
              steps: [
                'Factorise the denominator: 3125 = 5⁵.',
                'Only the prime 5 appears, so the form 2ⁿ × 5ᵐ holds (n = 0, m = 5).',
                'Therefore 13/3125 terminates — in fact 13/3125 = 0.00416.',
              ],
            },
          ],
          mistakes: [
            'Assuming every non-terminating decimal is irrational — recurring decimals are still rational.',
            'Forgetting to cancel a fraction to lowest terms before checking the denominator.',
            'Treating π = 22/7 as an exact value; 22/7 is only an approximation.',
          ],
          summary: 'Check the denominator in lowest terms: only 2s and 5s means the decimal terminates.',
        },
        questions: [
          q({
            d: 'Easy',
            p: 'Which of the following is an irrational number?',
            o: ['√16', '√2', '0.25', '22/7'],
            a: 'B',
            e: '√16 = 4, 0.25 = 1/4 and 22/7 are all rational. √2 cannot be written as p/q, so it is irrational.',
            s: ['√16 = 4, which is rational.', '0.25 = 25/100 = 1/4, rational.', '22/7 is a ratio of two integers, so it is rational.', '√2 has no fractional form — it is irrational.'],
            m: 'Confusing √16 with √2',
          }),
          q({
            d: 'Easy',
            p: 'The decimal expansion of 7/8 is',
            o: ['0.875', '0.¯{875}', '0.8¯{7}', '0.8755…'],
            a: 'A',
            e: '8 = 2³, so the denominator is of the form 2ⁿ and the expansion terminates: 7/8 = 0.875.',
            s: ['Factorise the denominator: 8 = 2³.', 'Only the prime 2 appears, so the decimal terminates.', '7 ÷ 8 = 0.875.'],
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Simplify 2^(1/3) × 2^(2/3).',
            a: '2',
            e: 'Add the exponents: 1/3 + 2/3 = 1, so the result is 2¹ = 2.',
            s: ['Use aᵐ × aⁿ = aᵐ⁺ⁿ.', '1/3 + 2/3 = 1.', 'Therefore 2^(1/3) × 2^(2/3) = 2¹ = 2.'],
            m: 'Multiplying the exponents instead of adding them',
          }),
          q({
            d: 'Medium',
            p: 'Rationalising the denominator of 1/(√3 + √2) gives',
            o: ['√3 − √2', '√3 + √2', '√5', '√6'],
            a: 'A',
            e: 'Multiply numerator and denominator by the conjugate √3 − √2. The denominator becomes (√3)² − (√2)² = 3 − 2 = 1.',
            s: ['Multiply by (√3 − √2)/(√3 − √2).', 'Denominator: (√3)² − (√2)² = 3 − 2 = 1.', 'Result: √3 − √2.'],
          }),
          q({
            d: 'Hard',
            t: 'numerical',
            p: 'If x = 3 + 2√2, find the value of x + 1/x.',
            a: '6',
            e: '1/x = 1/(3 + 2√2) = (3 − 2√2)/((3)² − (2√2)²) = (3 − 2√2)/1. So x + 1/x = (3 + 2√2) + (3 − 2√2) = 6.',
            s: ['Rationalise 1/x: multiply by the conjugate (3 − 2√2).', '(3 + 2√2)(3 − 2√2) = 9 − 8 = 1.', 'So 1/x = 3 − 2√2.', 'x + 1/x = (3 + 2√2) + (3 − 2√2) = 6.'],
            m: 'Forgetting to rationalise before adding',
          }),
          q({
            d: 'Expert',
            t: 'numerical',
            p: 'If (√5 + √2)² = a + b√10 with a and b rational, find a + b.',
            a: '9',
            e: '(√5 + √2)² = 5 + 2√10 + 2 = 7 + 2√10, so a = 7 and b = 2, giving a + b = 9.',
            s: ['Expand: (√5)² + 2(√5)(√2) + (√2)².', '= 5 + 2√10 + 2.', 'So a = 7, b = 2 and a + b = 9.'],
          }),
        ],
      },
      {
        title: 'Irrational Numbers & the Number Line',
        slug: 'irrational-numbers',
        summary: 'Locating √2, √3 and other surds on the number line using geometric construction.',
        lesson: {
          intro:
            'Irrational numbers cannot be written as a ratio of integers, yet they have an exact position on the number line. Pythagoras\' theorem gives a clean way to build them: a right triangle with legs of length 1 and 1 has a hypotenuse of length √2.',
          keyPoints: [
            'To locate √n, draw a right triangle whose legs are √(n−1) and 1; the hypotenuse is √n.',
            'The spiral of successive right triangles produces √2, √3, √4, √5 … on the same ray.',
            'Between any two distinct real numbers there are infinitely many rational and infinitely many irrational numbers.',
          ],
          formulas: [
            'Pythagoras: a² + b² = c²',
            '√n is the positive number whose square is n',
          ],
          examples: [
            {
              question: 'Locate √5 on the number line.',
              steps: [
                'Draw a right triangle with legs 2 and 1 (since 4 + 1 = 5).',
                'The hypotenuse is √(2² + 1²) = √5.',
                'Place the hypotenuse as an arc from the origin; where it lands is √5.',
              ],
            },
          ],
          mistakes: [
            'Measuring with a ruler and rounding instead of constructing exactly.',
            'Assuming √2 + √3 equals √5 — it does not.',
          ],
          summary: 'Surds live at exact points; constructions, not measurements, locate them.',
        },
        questions: [
          q({
            d: 'Easy',
            p: 'The hypotenuse of a right triangle with legs 1 and 1 measures',
            o: ['√2', '√3', '2', '1.5'],
            a: 'A',
            e: 'By Pythagoras, h² = 1² + 1² = 2, so h = √2.',
            s: ['h² = 1² + 1² = 2.', 'h = √2.'],
          }),
          q({
            d: 'Medium',
            t: 'boolean',
            p: '√2 + √3 = √5.',
            a: 'B',
            e: '√2 + √3 ≈ 3.146 while √5 ≈ 2.236, so the statement is false. Square roots do not add like that.',
            m: 'Adding radicals under one root sign',
          }),
          q({
            d: 'Hard',
            t: 'numerical',
            p: 'Find the length of the hypotenuse of a right triangle whose legs are √3 and 1.',
            a: '2',
            e: 'h² = (√3)² + 1² = 3 + 1 = 4, so h = 2.',
            s: ['h² = (√3)² + 1².', '= 3 + 1 = 4.', 'h = √4 = 2.'],
          }),
        ],
      },
      {
        title: 'Laws of Exponents',
        slug: 'laws-of-exponents',
        summary: 'Working with powers whose exponents are rational numbers.',
        lesson: {
          intro:
            'The exponent laws you already know keep working when the exponent is a fraction. A fractional exponent is just another way of writing a root: a^(1/n) is the nth root of a.',
          keyPoints: [
            'aᵐ × aⁿ = aᵐ⁺ⁿ, and aᵐ ÷ aⁿ = aᵐ⁻ⁿ.',
            '(aᵐ)ⁿ = aᵐⁿ, and (ab)ⁿ = aⁿbⁿ.',
            'a⁰ = 1 for any non-zero a, and a⁻ⁿ = 1/aⁿ.',
            'a^(1/n) = ⁿ√a, so a^(m/n) = (ⁿ√a)ᵐ.',
          ],
          formulas: ['aᵐ · aⁿ = aᵐ⁺ⁿ', 'aᵐ / aⁿ = aᵐ⁻ⁿ', '(aᵐ)ⁿ = aᵐⁿ', 'a⁻ⁿ = 1/aⁿ'],
          examples: [
            {
              question: 'Simplify (16)^(3/4).',
              steps: ['Write 16 = 2⁴.', '(2⁴)^(3/4) = 2³ = 8.'],
            },
            {
              question: 'Simplify 2^(5/2) × 2^(1/2).',
              steps: ['Add exponents: 5/2 + 1/2 = 3.', 'Result: 2³ = 8.'],
            },
          ],
          mistakes: [
            'Adding exponents when the bases differ.',
            'Writing a^(1/2) × b^(1/2) as (a + b)^(1/2).',
          ],
          summary: 'Same base: add exponents when multiplying. Same exponent: multiply the bases.',
        },
        questions: [
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'Evaluate 2⁵.',
            a: '32',
            e: '2⁵ = 2 × 2 × 2 × 2 × 2 = 32.',
            s: ['2 × 2 = 4', '4 × 2 = 8', '8 × 2 = 16', '16 × 2 = 32'],
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Evaluate (16)^(3/4).',
            a: '8',
            e: '16 = 2⁴, so (2⁴)^(3/4) = 2³ = 8.',
            s: ['Write 16 = 2⁴.', 'Multiply exponents: 4 × 3/4 = 3.', '2³ = 8.'],
          }),
          q({
            d: 'Hard',
            t: 'numerical',
            p: 'Simplify 2^(1/2) × 2^(3/2) × 2¹ and give the value.',
            a: '8',
            e: 'The exponents add to 1/2 + 3/2 + 1 = 3, so the expression equals 2³ = 8.',
            s: ['Add the exponents: 1/2 + 3/2 + 1 = 3.', '2³ = 8.'],
          }),
          q({
            d: 'Expert',
            p: 'If 2ˣ = 3ʸ = 6ᶻ, which relation must hold?',
            o: ['1/z = 1/x + 1/y', 'z = xy', '1/x = 1/y + 1/z', 'x + y = z'],
            a: 'A',
            e: 'Let 2ˣ = 3ʸ = 6ᶻ = k. Then x = log k / log 2, y = log k / log 3, z = log k / log 6. Since log 6 = log 2 + log 3, we get 1/z = 1/x + 1/y.',
            s: ['Set 2ˣ = 3ʸ = 6ᶻ = k.', 'x = log k / log 2, y = log k / log 3, z = log k / log 6.', 'log 6 = log 2 + log 3.', 'Therefore 1/z = 1/x + 1/y.'],
          }),
        ],
      },
    ],
  },
  {
    title: 'Polynomials',
    slug: 'polynomials',
    icon: '✖️',
    description: 'Zeros, degrees, algebraic identities and the remainder and factor theorems.',
    topics: [
      {
        title: 'Zeros of a Polynomial',
        slug: 'zeros-of-a-polynomial',
        summary: 'What a zero really means, and how to read it off a graph or an equation.',
        lesson: {
          intro:
            'A polynomial in x is an expression of the form aₙxⁿ + … + a₁x + a₀ where the exponents are whole numbers and the coefficients are real. A zero of a polynomial is a value of x that makes the polynomial equal to zero.',
          keyPoints: [
            'The degree is the highest power of the variable with a non-zero coefficient.',
            'A non-zero constant polynomial has degree 0; the zero polynomial has no defined degree.',
            'A polynomial of degree n has at most n zeros.',
            'x = a is a zero of p(x) exactly when p(a) = 0.',
          ],
          formulas: ['p(a) = 0 ⇔ (x − a) is a factor of p(x)', 'Degree of a constant ≠ 0 is 0'],
          examples: [
            {
              question: 'Find the zero of p(x) = 2x + 6.',
              steps: ['Set 2x + 6 = 0.', '2x = −6.', 'x = −3.'],
            },
            {
              question: 'Verify that x = 1 is a zero of p(x) = x² − 3x + 2.',
              steps: ['p(1) = 1 − 3 + 2 = 0.', 'Since p(1) = 0, x = 1 is a zero.'],
            },
          ],
          mistakes: [
            'Confusing the zero of a polynomial with the zero polynomial.',
            'Counting repeated roots as separate zeros when asked for distinct zeros.',
          ],
          summary: 'A zero is an input that makes the polynomial vanish — always check by substitution.',
        },
        questions: [
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'What is the degree of 4x³ + 2x − 7?',
            a: '3',
            e: 'The highest power of x with a non-zero coefficient is 3.',
          }),
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'Find the zero of p(x) = 2x + 6.',
            a: '-3',
            e: 'Solve 2x + 6 = 0 to get x = −3.',
            s: ['2x + 6 = 0', '2x = −6', 'x = −3'],
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Find the value of k if x = 2 is a zero of p(x) = x² − kx + 4.',
            a: '4',
            e: 'p(2) = 4 − 2k + 4 = 0, so 8 = 2k and k = 4.',
            s: ['p(2) = 2² − k(2) + 4.', '4 − 2k + 4 = 0.', '8 = 2k, so k = 4.'],
          }),
          q({
            d: 'Medium',
            p: 'The number of zeros of a polynomial of degree 5 is at most',
            o: ['5', '4', '6', '3'],
            a: 'A',
            e: 'A polynomial of degree n has at most n zeros, so degree 5 gives at most 5 zeros.',
          }),
          q({
            d: 'Hard',
            p: 'If α and β are the zeros of x² − 5x + 6, then α + β equals',
            o: ['5', '6', '−5', '−6'],
            a: 'A',
            e: 'For ax² + bx + c, the sum of zeros is −b/a = 5/1 = 5.',
            s: ['Compare with ax² + bx + c: a = 1, b = −5, c = 6.', 'Sum of zeros = −b/a = 5.'],
          }),
          q({
            d: 'Expert',
            t: 'numerical',
            p: 'If α and β are the zeros of 2x² − 7x + 3, find αβ + α + β.',
            a: '5',
            e: 'αβ = c/a = 3/2 and α + β = −b/a = 7/2, so the total is 3/2 + 7/2 = 5.',
            s: ['αβ = c/a = 3/2 = 1.5.', 'α + β = −b/a = 7/2 = 3.5.', 'Sum = 1.5 + 3.5 = 5.'],
          }),
        ],
      },
      {
        title: 'Algebraic Identities & Factorisation',
        slug: 'algebraic-identities',
        summary: 'The four identities you will use for the rest of your life, and how to spot them.',
        lesson: {
          intro:
            'An identity is an equation that is true for every value of the variable. Memorising the standard identities turns slow expansion into one-line answers.',
          keyPoints: [
            '(a + b)² = a² + 2ab + b²',
            '(a − b)² = a² − 2ab + b²',
            'a² − b² = (a + b)(a − b)',
            '(x + a)(x + b) = x² + (a + b)x + ab',
            '(a + b)³ = a³ + b³ + 3ab(a + b)',
          ],
          formulas: [
            'a³ + b³ = (a + b)(a² − ab + b²)',
            'a³ − b³ = (a − b)(a² + ab + b²)',
            'a³ + b³ + c³ − 3abc = (a + b + c)(a² + b² + c² − ab − bc − ca)',
          ],
          examples: [
            {
              question: 'Expand (2x + 3y)².',
              steps: ['(a + b)² = a² + 2ab + b² with a = 2x, b = 3y.', 'a² = 4x², 2ab = 12xy, b² = 9y².', 'Result: 4x² + 12xy + 9y².'],
            },
            {
              question: 'Factorise x² − 9.',
              steps: ['Recognise the difference of squares: x² − 3².', 'Apply a² − b² = (a + b)(a − b).', 'Result: (x + 3)(x − 3).'],
            },
          ],
          mistakes: [
            'Writing (a + b)² = a² + b² and dropping the middle term 2ab.',
            'Forgetting the sign when using a³ − b³.',
          ],
          summary: 'The middle term 2ab is where most marks are lost — never drop it.',
        },
        questions: [
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'Expand (x + 3)² and give the coefficient of x.',
            a: '6',
            e: '(x + 3)² = x² + 6x + 9, so the coefficient of x is 6.',
            s: ['(x + 3)² = x² + 2(3)x + 9.', 'Coefficient of x is 6.'],
          }),
          q({
            d: 'Easy',
            p: 'Factorise x² − 16.',
            o: ['(x − 4)(x + 4)', '(x − 4)²', '(x − 8)(x + 2)', '(x − 2)(x + 8)'],
            a: 'A',
            e: 'x² − 16 is a difference of squares: x² − 4² = (x − 4)(x + 4).',
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Find the coefficient of x in (x + 2)(x − 3).',
            a: '-1',
            e: '(x + 2)(x − 3) = x² − 3x + 2x − 6 = x² − x − 6, so the coefficient of x is −1.',
            s: ['x·x = x²', 'x·(−3) = −3x', '2·x = 2x', '2·(−3) = −6', 'Combine: x² − x − 6.'],
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Evaluate 103 × 97 using an identity.',
            a: '9991',
            e: '103 × 97 = (100 + 3)(100 − 3) = 100² − 3² = 10000 − 9 = 9991.',
            s: ['Write 103 = 100 + 3 and 97 = 100 − 3.', 'Use a² − b².', '10000 − 9 = 9991.'],
          }),
          q({
            d: 'Hard',
            p: 'If a + b + c = 0, then a³ + b³ + c³ equals',
            o: ['3abc', '0', 'a³ + b³', 'abc'],
            a: 'A',
            e: 'a³ + b³ + c³ − 3abc = (a + b + c)(a² + b² + c² − ab − bc − ca). If a + b + c = 0 the whole right side vanishes, so a³ + b³ + c³ = 3abc.',
            s: ['Use a³ + b³ + c³ − 3abc = (a + b + c)(…).', 'Set a + b + c = 0.', 'Then a³ + b³ + c³ = 3abc.'],
          }),
          q({
            d: 'Expert',
            t: 'numerical',
            p: 'If x − y = 4 and xy = 2, find x³ − y³.',
            a: '88',
            e: 'x³ − y³ = (x − y)³ + 3xy(x − y) = 64 + 3(2)(4) = 64 + 24 = 88.',
            s: ['x³ − y³ = (x − y)³ + 3xy(x − y).', '(4)³ = 64.', '3xy(x − y) = 3 × 2 × 4 = 24.', 'Total = 88.'],
          }),
        ],
      },
      {
        title: 'Remainder & Factor Theorem',
        slug: 'remainder-factor-theorem',
        summary: 'Two theorems that let you test factors without long division.',
        lesson: {
          intro:
            'Divide a polynomial p(x) by a linear expression (x − a) and the remainder is simply p(a). That single fact — the Remainder Theorem — immediately gives the Factor Theorem.',
          keyPoints: [
            'Remainder Theorem: p(x) = (x − a)·q(x) + p(a).',
            'Factor Theorem: (x − a) is a factor of p(x) if and only if p(a) = 0.',
            'If a polynomial is divided by (ax + b), evaluate at x = −b/a.',
          ],
          formulas: ['p(x) ÷ (x − a) → remainder = p(a)', 'p(−b/a) = 0 ⇔ (ax + b) is a factor'],
          examples: [
            {
              question: 'Find the remainder when x³ + 3x² − 4 is divided by x − 2.',
              steps: ['Evaluate p(2) = 8 + 12 − 4 = 16.', 'By the Remainder Theorem the remainder is 16.'],
            },
            {
              question: 'Is (x + 1) a factor of x³ + 3x² + 3x + 1?',
              steps: ['Evaluate p(−1) = −1 + 3 − 3 + 1 = 0.', 'Since p(−1) = 0, (x + 1) is a factor.'],
            },
          ],
          mistakes: [
            'Substituting a instead of −a when the divisor is (x + a).',
            'Assuming a zero remainder proves the quotient has integer coefficients.',
          ],
          summary: 'To test (x − a), plug in a. To test (x + a), plug in −a.',
        },
        questions: [
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'Find the remainder when p(x) = x² + 2x + 1 is divided by (x − 1).',
            a: '4',
            e: 'p(1) = 1 + 2 + 1 = 4, so the remainder is 4.',
            s: ['Apply the Remainder Theorem: remainder = p(1).', 'p(1) = 1 + 2 + 1 = 4.'],
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Find k if (x − 1) is a factor of p(x) = x³ − kx² + 2x − 3.',
            a: '0',
            e: 'p(1) = 1 − k + 2 − 3 = 0, so −k = 0 and k = 0.',
            s: ['p(1) = 1 − k + 2 − 3.', 'Simplify: −k + 0 = 0.', 'k = 0.'],
          }),
          q({
            d: 'Hard',
            p: 'Factorise x³ − 3x² − 9x − 5.',
            o: ['(x + 1)²(x − 5)', '(x − 1)²(x + 5)', '(x + 1)(x − 5)²', '(x + 5)(x − 1)²'],
            a: 'A',
            e: 'p(−1) = −1 − 3 + 9 − 5 = 0, so (x + 1) is a factor. Dividing gives x² − 4x − 5 = (x − 5)(x + 1). Hence p(x) = (x + 1)²(x − 5).',
            s: ['Test x = −1: p(−1) = −1 − 3 + 9 − 5 = 0.', 'Divide by (x + 1) to get x² − 4x − 5.', 'x² − 4x − 5 = (x − 5)(x + 1).', 'p(x) = (x + 1)²(x − 5).'],
          }),
        ],
      },
    ],
  },
  {
    title: 'Coordinate Geometry',
    slug: 'coordinate-geometry',
    icon: '📍',
    description: 'The Cartesian plane, coordinates of a point and how to plot them.',
    topics: [
      {
        title: 'The Cartesian Plane',
        slug: 'cartesian-plane',
        summary: 'Axes, quadrants, abscissa and ordinate — the grammar of the plane.',
        lesson: {
          intro:
            'Two perpendicular number lines — the x-axis and the y-axis — divide the plane into four quadrants. Every point is described by an ordered pair (x, y): the x-coordinate (abscissa) says how far to move horizontally, the y-coordinate (ordinate) says how far vertically.',
          keyPoints: [
            'The axes meet at the origin O(0, 0).',
            'Quadrant I: (+, +), II: (−, +), III: (−, −), IV: (+, −).',
            'A point on the x-axis has y = 0; a point on the y-axis has x = 0.',
            'The order matters: (3, 5) and (5, 3) are different points.',
          ],
          formulas: ['Quadrant I: x > 0, y > 0', 'Quadrant II: x < 0, y > 0', 'Quadrant III: x < 0, y < 0', 'Quadrant IV: x > 0, y < 0'],
          examples: [
            {
              question: 'In which quadrant does (−3, −6) lie?',
              steps: ['Both coordinates are negative.', 'Negative x and negative y places the point in Quadrant III.'],
            },
            {
              question: 'Where does the point (0, −4) lie?',
              steps: ['The x-coordinate is 0, so the point is on the y-axis.', 'Since y = −4 is negative, it lies on the negative y-axis.'],
            },
          ],
          mistakes: [
            'Swapping abscissa and ordinate.',
            'Calling the axes part of a quadrant — points on an axis lie in no quadrant.',
          ],
          summary: 'Read the signs first: they tell you the quadrant before you count anything.',
        },
        questions: [
          q({
            d: 'Easy',
            p: 'The point (3, −4) lies in',
            o: ['Quadrant IV', 'Quadrant II', 'Quadrant I', 'Quadrant III'],
            a: 'A',
            e: 'x = 3 is positive and y = −4 is negative, which is Quadrant IV.',
          }),
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'What is the abscissa of the point (−2, 5)?',
            a: '-2',
            e: 'The abscissa is the x-coordinate, which is −2.',
          }),
          q({
            d: 'Medium',
            p: 'Which of these points lies on the y-axis?',
            o: ['(0, 7)', '(7, 0)', '(0, 0)', '(−7, 7)'],
            a: 'A',
            e: 'A point on the y-axis has x = 0. Only (0, 7) satisfies that (the origin lies on both axes).',
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Find the distance of the point (6, 8) from the origin.',
            a: '10',
            e: 'Distance = √(6² + 8²) = √(36 + 64) = √100 = 10.',
            s: ['Use d = √(x² + y²).', 'x² + y² = 36 + 64 = 100.', 'd = 10.'],
          }),
          q({
            d: 'Hard',
            t: 'numerical',
            p: 'Find the length of the line segment joining P(2, 3) and Q(6, 3).',
            a: '4',
            e: 'The y-coordinates are equal, so the segment is horizontal and its length is |6 − 2| = 4.',
            s: ['Same y-coordinate ⇒ horizontal segment.', 'Length = |x₂ − x₁| = |6 − 2| = 4.'],
          }),
          q({
            d: 'Expert',
            t: 'numerical',
            p: 'Find the area of the triangle with vertices A(0, 0), B(4, 0) and C(4, 3).',
            a: '6',
            e: 'AB lies along the x-axis with length 4 and the height from C to AB is 3, so the area is ½ × 4 × 3 = 6.',
            s: ['Base AB = 4 along the x-axis.', 'Height from C to AB = 3.', 'Area = ½ × 4 × 3 = 6 square units.'],
          }),
        ],
      },
    ],
  },
  {
    title: 'Linear Equations in Two Variables',
    slug: 'linear-equations',
    icon: '📈',
    description: 'Solutions, graphs and the geometry of ax + by + c = 0.',
    topics: [
      {
        title: 'Solutions of a Linear Equation',
        slug: 'solutions-of-linear-equation',
        summary: 'Every linear equation in two variables has infinitely many solutions.',
        lesson: {
          intro:
            'An equation of the form ax + by + c = 0, where a and b are not both zero, is a linear equation in two variables. A solution is any pair (x, y) that satisfies it. Because you can pick any x and solve for y, there are infinitely many solutions.',
          keyPoints: [
            'A solution is an ordered pair that makes the equation true.',
            'The graph of a linear equation in two variables is a straight line.',
            'Every point on the line is a solution; every solution lies on the line.',
            'An equation of the form y = k is a horizontal line; x = k is a vertical line.',
          ],
          formulas: ['ax + by + c = 0, a² + b² ≠ 0', 'y = mx + c is the slope-intercept form'],
          examples: [
            {
              question: 'Find two solutions of x + 2y = 8.',
              steps: ['Put x = 0: 2y = 8, so y = 4. Solution (0, 4).', 'Put y = 0: x = 8. Solution (8, 0).'],
            },
            {
              question: 'Write 3x − y = 5 in the form y = mx + c.',
              steps: ['Rearrange: −y = −3x + 5.', 'Multiply by −1: y = 3x − 5.'],
            },
          ],
          mistakes: [
            'Stopping after one solution when several are asked for.',
            'Treating x = 3 as “no solution” because y is missing.',
          ],
          summary: 'Choose a value for one variable and solve for the other — that is all a solution is.',
        },
        questions: [
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'If x + 2y = 8 and x = 2, find y.',
            a: '3',
            e: '2 + 2y = 8 gives 2y = 6, so y = 3.',
            s: ['Substitute x = 2: 2 + 2y = 8.', '2y = 6.', 'y = 3.'],
          }),
          q({
            d: 'Easy',
            p: 'Which of the following is a linear equation in two variables?',
            o: ['2x + 3y = 7', 'x² + y = 3', 'x + 1/x = 5', 'y = √x'],
            a: 'A',
            e: '2x + 3y = 7 has both variables to the first power, so it is linear in two variables.',
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'If 3x − y = 5 and y = 4, find x.',
            a: '3',
            e: '3x − 4 = 5 gives 3x = 9, so x = 3.',
            s: ['Substitute y = 4: 3x − 4 = 5.', '3x = 9.', 'x = 3.'],
          }),
          q({
            d: 'Medium',
            p: 'How many solutions does a linear equation in two variables have?',
            o: ['Infinitely many', 'Exactly one', 'Exactly two', 'None'],
            a: 'A',
            e: 'For every value of x you can solve for y, so there are infinitely many solutions.',
          }),
          q({
            d: 'Hard',
            t: 'numerical',
            p: 'The line y = 2x + 3 passes through the point (0, k). Find k.',
            a: '3',
            e: 'Substituting x = 0 gives y = 2(0) + 3 = 3, so k = 3.',
            s: ['Substitute x = 0.', 'y = 0 + 3 = 3.', 'k = 3.'],
          }),
          q({
            d: 'Expert',
            p: 'The equation of the line parallel to the x-axis and 4 units above it is',
            o: ['y = 4', 'x = 4', 'y = x + 4', 'y = −4'],
            a: 'A',
            e: 'A line parallel to the x-axis has a constant y-coordinate. Four units above the axis means y = 4.',
          }),
        ],
      },
    ],
  },
  {
    title: "Introduction to Euclid's Geometry",
    slug: 'euclids-geometry',
    icon: '📏',
    description: 'Definitions, axioms and postulates — the rules of the game.',
    topics: [
      {
        title: 'Definitions, Axioms and Postulates',
        slug: 'definitions-axioms-postulates',
        summary: 'The difference between a definition, a common notion and a postulate.',
        lesson: {
          intro:
            'Euclid organised geometry into a chain: undefined terms, definitions, axioms (assumed truths common to all mathematics), postulates (assumptions specific to geometry) and theorems (proved statements). Every result must trace back to this foundation.',
          keyPoints: [
            'A point is that which has no part; a line is breadthless length.',
            'A solid has three dimensions, a surface two, and a line one.',
            'Axioms are universal — “things which are equal to the same thing are equal to one another”.',
            'Postulates are geometrical assumptions, such as “a straight line may be drawn from any one point to any other point”.',
            'Theorems are proved from axioms and postulates; they are not assumed.',
          ],
          formulas: [
            'Postulate 1: one straight line through any two points',
            'Postulate 2: a terminated line can be produced indefinitely',
            'Postulate 3: a circle can be drawn with any centre and any radius',
            'Postulate 4: all right angles are equal to one another',
          ],
          examples: [
            {
              question: 'Show that the angles in a linear pair are supplementary.',
              steps: ['A linear pair sits on a straight line.', 'A straight angle measures 180°.', 'Therefore the two angles sum to 180°.'],
            },
          ],
          mistakes: [
            'Calling Euclid\'s axioms “theorems” — they are assumptions, not proved results.',
            'Treating “all right angles are equal” as obvious enough to skip — it is a postulate.',
          ],
          summary: 'Axioms are universal assumptions; postulates are geometric ones; theorems are earned by proof.',
        },
        questions: [
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'How many dimensions does a solid have?',
            a: '3',
            e: 'A solid has length, breadth and height — three dimensions.',
          }),
          q({
            d: 'Easy',
            p: '“Things which are equal to the same thing are equal to one another” is',
            o: ['An axiom', 'A postulate', 'A definition', 'A theorem'],
            a: 'A',
            e: 'This is one of Euclid\'s common notions — an axiom, since it applies to all quantities, not only geometry.',
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'How many dimensions does a surface have?',
            a: '2',
            e: 'A surface has length and breadth but no thickness, so it has two dimensions.',
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'At most how many points can two distinct straight lines have in common?',
            a: '1',
            e: 'Two distinct straight lines meet in at most one point.',
          }),
          q({
            d: 'Hard',
            p: '“Through two distinct points there is a unique line” is a statement of',
            o: ['A postulate', 'An axiom', 'A definition', 'A contradiction'],
            a: 'A',
            e: 'It is a geometric assumption about lines, which makes it a postulate.',
          }),
          q({
            d: 'Expert',
            p: "Euclid's fifth postulate is essentially about",
            o: ['Parallel lines', 'Right angles', 'Circles', 'Triangles'],
            a: 'A',
            e: 'The fifth postulate states that if a line falling on two lines makes interior angles on the same side summing to less than two right angles, the two lines meet on that side — an equivalent of the parallel postulate.',
          }),
        ],
      },
    ],
  },
  {
    title: 'Lines and Angles',
    slug: 'lines-and-angles',
    icon: '📐',
    description: 'Complementary, supplementary, linear pairs and the angle theorems for parallel lines.',
    topics: [
      {
        title: 'Pairs of Angles',
        slug: 'pairs-of-angles',
        summary: 'Complementary, supplementary, adjacent and linear pairs.',
        lesson: {
          intro:
            'Two angles are complementary when they add to 90°, supplementary when they add to 180°. When they also share a vertex and an arm they form an adjacent pair, and when their non-common arms are opposite rays they form a linear pair.',
          keyPoints: [
            'Complementary angles sum to 90°; supplementary angles sum to 180°.',
            'A linear pair is always supplementary.',
            'Vertically opposite angles are equal.',
            'If two lines intersect, the four angles formed make two pairs of vertically opposite angles.',
          ],
          formulas: ['Complement of x° = (90 − x)°', 'Supplement of x° = (180 − x)°'],
          examples: [
            {
              question: 'Find the complement of 35°.',
              steps: ['90° − 35° = 55°.'],
            },
            {
              question: 'An angle is 20° more than its complement. Find the angle.',
              steps: ['Let the angle be x, so its complement is 90 − x.', 'x = (90 − x) + 20.', '2x = 110, x = 55°.'],
            },
          ],
          mistakes: [
            'Mixing up complement (90°) and supplement (180°).',
            'Assuming adjacent angles are always supplementary — only linear pairs are.',
          ],
          summary: 'Complement → 90. Supplement → 180. Linear pair → supplementary and adjacent.',
        },
        questions: [
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'Two angles are complementary. If one is 35°, what is the other?',
            a: '55',
            e: '90 − 35 = 55.',
          }),
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'The supplement of 110° is',
            a: '70',
            e: '180 − 110 = 70.',
          }),
          q({
            d: 'Medium',
            t: 'boolean',
            p: 'A linear pair of angles is always supplementary.',
            a: 'A',
            e: 'The non-common arms form a straight line, so the two angles sum to 180°.',
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Two lines intersect and one of the angles formed is 42°. What is the measure of its vertically opposite angle?',
            a: '42',
            e: 'Vertically opposite angles are equal, so the answer is 42°.',
          }),
          q({
            d: 'Hard',
            t: 'numerical',
            p: 'The angles of a triangle are x, 2x and 3x. Find x in degrees.',
            a: '30',
            e: 'x + 2x + 3x = 180 gives 6x = 180, so x = 30.',
            s: ['Sum of angles = 180°.', '6x = 180.', 'x = 30.'],
          }),
          q({
            d: 'Expert',
            t: 'numerical',
            p: 'In triangle ABC, ∠A = 70° and ∠B = 60°. Find the exterior angle at vertex C in degrees.',
            a: '130',
            e: 'The exterior angle equals the sum of the two interior opposite angles: 70 + 60 = 130.',
            s: ['Exterior angle = sum of interior opposite angles.', '70 + 60 = 130.'],
          }),
        ],
      },
      {
        title: 'Parallel Lines and a Transversal',
        slug: 'parallel-lines-transversal',
        summary: 'Corresponding, alternate and co-interior angles.',
        lesson: {
          intro:
            'When a transversal crosses two parallel lines it creates eight angles in a fixed pattern: corresponding angles are equal, alternate interior angles are equal, and co-interior angles are supplementary.',
          keyPoints: [
            'Corresponding angles are equal when the lines are parallel.',
            'Alternate interior and alternate exterior angles are equal.',
            'Co-interior (same-side interior) angles are supplementary.',
            'Each of these facts reverses: if a pair matches, the lines are parallel.',
          ],
          formulas: [
            'Corresponding: ∠1 = ∠5',
            'Alternate interior: ∠3 = ∠6',
            'Co-interior: ∠3 + ∠5 = 180°',
          ],
          examples: [
            {
              question: 'A transversal cuts two parallel lines so that one angle is 65°. Find its alternate interior angle.',
              steps: ['Alternate interior angles are equal.', 'Therefore the angle is 65°.'],
            },
          ],
          mistakes: [
            'Assuming the lines are parallel without being told.',
            'Mixing up alternate and co-interior angles.',
          ],
          summary: 'Equal for corresponding and alternate; 180° for co-interior.',
        },
        questions: [
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Two parallel lines are cut by a transversal. If one angle is 65°, find its co-interior angle in degrees.',
            a: '115',
            e: 'Co-interior angles are supplementary: 180 − 65 = 115.',
            s: ['Co-interior angles sum to 180°.', '180 − 65 = 115.'],
          }),
          q({
            d: 'Hard',
            t: 'boolean',
            p: 'If a transversal makes a pair of corresponding angles equal, the two lines are parallel.',
            a: 'A',
            e: 'The converse of the corresponding-angle theorem holds, so the lines are parallel.',
          }),
        ],
      },
    ],
  },
  {
    title: 'Triangles',
    slug: 'triangles',
    icon: '🔺',
    description: 'Congruence criteria, the angle-sum property and inequalities in a triangle.',
    topics: [
      {
        title: 'Congruence of Triangles',
        slug: 'congruence-of-triangles',
        summary: 'SSS, SAS, ASA and RHS — and why AAA is not enough.',
        lesson: {
          intro:
            'Two triangles are congruent when they have exactly the same size and shape. Instead of checking all six measurements, three well-chosen ones are enough — but only in the right combinations.',
          keyPoints: [
            'SSS: three pairs of equal sides.',
            'SAS: two sides and the included angle.',
            'ASA: two angles and the included side.',
            'RHS: right angle, hypotenuse and one side.',
            'AAA only proves similarity, not congruence.',
          ],
          formulas: ['CPCT: corresponding parts of congruent triangles are equal'],
          examples: [
            {
              question: 'In ΔABC and ΔPQR, AB = PQ, ∠B = ∠Q and BC = QR. Are they congruent?',
              steps: ['Two sides and the included angle are equal.', 'By SAS the triangles are congruent.'],
            },
          ],
          mistakes: [
            'Using SSA (two sides and a non-included angle) — it is not a valid criterion.',
            'Matching corresponding parts in the wrong order when naming the triangles.',
          ],
          summary: 'SAS needs the angle between the two sides; ASA needs the side between the two angles.',
        },
        questions: [
          q({
            d: 'Easy',
            p: 'Which criterion proves congruence when three pairs of sides are equal?',
            o: ['SSS', 'ASA', 'AAA', 'RHS'],
            a: 'A',
            e: 'Three pairs of equal sides is the SSS criterion.',
          }),
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'In ΔABC, AB = AC and ∠B = 50°. Find ∠C in degrees.',
            a: '50',
            e: 'Angles opposite equal sides are equal, so ∠C = ∠B = 50°.',
          }),
          q({
            d: 'Medium',
            p: 'Which of these is NOT a valid congruence criterion?',
            o: ['AAA', 'SAS', 'ASA', 'RHS'],
            a: 'A',
            e: 'Equal angles only fix the shape, not the size, so AAA gives similarity, not congruence.',
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Two angles of a triangle are 48° and 62°. Find the third angle in degrees.',
            a: '70',
            e: '180 − (48 + 62) = 180 − 110 = 70.',
            s: ['Sum of angles = 180°.', '48 + 62 = 110.', 'Third angle = 70.'],
          }),
          q({
            d: 'Hard',
            t: 'numerical',
            p: 'In right triangle ABC, ∠A = 90°, AB = 3 and AC = 4. Find BC.',
            a: '5',
            e: 'BC² = AB² + AC² = 9 + 16 = 25, so BC = 5.',
            s: ['Apply Pythagoras.', '3² + 4² = 9 + 16 = 25.', 'BC = 5.'],
          }),
          q({
            d: 'Expert',
            t: 'numerical',
            p: 'Two interior opposite angles of a triangle are 40° and 60°. Find the exterior angle at the third vertex in degrees.',
            a: '100',
            e: 'The exterior angle equals the sum of the two interior opposite angles: 40 + 60 = 100.',
          }),
        ],
      },
      {
        title: 'Inequalities in a Triangle',
        slug: 'inequalities-in-a-triangle',
        summary: 'The bigger side faces the bigger angle, and sides must obey the triangle inequality.',
        lesson: {
          intro:
            'A triangle cannot have any three side lengths you like. The sum of any two sides must exceed the third, and the largest angle always sits opposite the longest side.',
          keyPoints: [
            'Triangle inequality: the sum of any two sides is greater than the third side.',
            'In any triangle, the side opposite the larger angle is longer.',
            'The difference of any two sides is less than the third side.',
          ],
          formulas: ['a + b > c, b + c > a, c + a > b'],
          examples: [
            {
              question: 'Can 3, 4 and 8 be the sides of a triangle?',
              steps: ['Check 3 + 4 = 7, which is less than 8.', 'The triangle inequality fails, so no such triangle exists.'],
            },
          ],
          mistakes: [
            'Checking only one pair of sides instead of all three.',
            'Assuming the shortest side is opposite the largest angle.',
          ],
          summary: 'Add any two sides — the total must beat the third.',
        },
        questions: [
          q({
            d: 'Medium',
            t: 'boolean',
            p: 'A triangle can have sides 3, 4 and 8.',
            a: 'B',
            e: '3 + 4 = 7 < 8, so the triangle inequality fails and the statement is false.',
          }),
          q({
            d: 'Hard',
            t: 'numerical',
            p: 'Two sides of a triangle are 5 and 7. What is the smallest integer value the third side can take?',
            a: '3',
            e: 'The third side s must satisfy |7 − 5| < s < 12, so 2 < s < 12. The smallest integer is 3.',
            s: ['|7 − 5| < s < 7 + 5.', '2 < s < 12.', 'Smallest integer = 3.'],
          }),
        ],
      },
    ],
  },
  {
    title: 'Quadrilaterals',
    slug: 'quadrilaterals',
    icon: '🔷',
    description: 'Angle sums, parallelograms, the mid-point theorem and special quadrilaterals.',
    topics: [
      {
        title: 'Angle Sum Property',
        slug: 'angle-sum-property',
        summary: 'The four angles of any quadrilateral add to 360°.',
        lesson: {
          intro:
            'Draw a diagonal and a quadrilateral splits into two triangles. Since each triangle contributes 180°, the four angles of the quadrilateral must total 360°.',
          keyPoints: [
            'The angles of a quadrilateral sum to 360°.',
            'In a parallelogram, opposite angles are equal and adjacent angles are supplementary.',
            'Each angle of a rectangle and of a square is 90°.',
            'The diagonals of a parallelogram bisect each other.',
          ],
          formulas: ['∠A + ∠B + ∠C + ∠D = 360°'],
          examples: [
            {
              question: 'Three angles of a quadrilateral are 70°, 90° and 110°. Find the fourth.',
              steps: ['Sum of all four = 360°.', '70 + 90 + 110 = 270.', 'Fourth angle = 360 − 270 = 90°.'],
            },
          ],
          mistakes: [
            'Using 180° instead of 360°.',
            'Assuming all quadrilaterals have equal diagonals.',
          ],
          summary: 'One diagonal, two triangles, 360 degrees.',
        },
        questions: [
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'The sum of the angles of a quadrilateral is',
            a: '360',
            e: 'A diagonal splits the quadrilateral into two triangles, so the total is 2 × 180° = 360°.',
          }),
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'Each angle of a rectangle measures',
            a: '90',
            e: 'All four angles of a rectangle are right angles.',
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Three angles of a quadrilateral are 70°, 90° and 110°. Find the fourth angle in degrees.',
            a: '90',
            e: '360 − (70 + 90 + 110) = 360 − 270 = 90.',
            s: ['Sum = 360°.', '70 + 90 + 110 = 270.', 'Fourth = 90.'],
          }),
          q({
            d: 'Medium',
            p: 'In a parallelogram ABCD, if ∠A = 70°, then ∠B equals',
            o: ['110°', '70°', '20°', '140°'],
            a: 'A',
            e: 'Adjacent angles of a parallelogram are supplementary: 180 − 70 = 110.',
          }),
          q({
            d: 'Hard',
            t: 'boolean',
            p: 'The diagonals of a rhombus bisect each other at right angles.',
            a: 'A',
            e: 'In a rhombus the diagonals are perpendicular bisectors of each other, so the statement is true.',
          }),
          q({
            d: 'Expert',
            p: 'The line segment joining the mid-points of two sides of a triangle is',
            o: ['Parallel to the third side and half of it', 'Equal to the third side', 'Perpendicular to the third side', 'Twice the third side'],
            a: 'A',
            e: 'This is the Mid-point Theorem.',
          }),
        ],
      },
    ],
  },
  {
    title: 'Circles',
    slug: 'circles',
    icon: '⭕',
    description: 'Chords, arcs, angles at the centre and cyclic quadrilaterals.',
    topics: [
      {
        title: 'Angles in a Circle',
        slug: 'angles-in-a-circle',
        summary: 'The angle at the centre, the angle in a semicircle and equal chords.',
        lesson: {
          intro:
            'A chord splits a circle into two arcs. The angle a chord makes at the centre is exactly twice the angle it makes at any point of the alternate segment. That single relationship drives most circle results in Class 9.',
          keyPoints: [
            'Equal chords of a circle subtend equal angles at the centre.',
            'The angle subtended by an arc at the centre is double the angle subtended by it at any point on the remaining part.',
            'The angle in a semicircle is a right angle.',
            'Angles in the same segment of a circle are equal.',
            'The perpendicular from the centre of a circle to a chord bisects the chord.',
            'Equal chords are equidistant from the centre.',
          ],
          formulas: ['∠BOC = 2 ∠BAC (same arc BC)', 'Angle in a semicircle = 90°'],
          examples: [
            {
              question: 'An arc subtends 40° at a point on the remaining part of the circle. What does it subtend at the centre?',
              steps: ['The angle at the centre is twice the angle at the circumference.', '2 × 40° = 80°.'],
            },
          ],
          mistakes: [
            'Halving instead of doubling when moving from centre to circumference.',
            'Forgetting that the 90° result applies only to a semicircle.',
          ],
          summary: 'Centre angle = 2 × circumference angle on the same arc.',
        },
        questions: [
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'The angle in a semicircle measures',
            a: '90',
            e: 'Thales\' theorem: an angle subtended by a diameter at the circumference is 90°.',
          }),
          q({
            d: 'Easy',
            t: 'boolean',
            p: 'Equal chords of a circle subtend equal angles at the centre.',
            a: 'A',
            e: 'This is a standard theorem and it is true.',
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'An arc subtends 40° at a point on the remaining part of the circle. Find the angle it subtends at the centre in degrees.',
            a: '80',
            e: 'The angle at the centre is double the angle at the circumference: 2 × 40 = 80.',
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Opposite angles of a cyclic quadrilateral sum to',
            a: '180',
            e: 'In a cyclic quadrilateral, opposite angles are supplementary.',
          }),
          q({
            d: 'Hard',
            t: 'boolean',
            p: 'The perpendicular from the centre of a circle to a chord bisects the chord.',
            a: 'A',
            e: 'This is a standard theorem and it is true.',
          }),
          q({
            d: 'Expert',
            t: 'numerical',
            p: 'In a cyclic quadrilateral ABCD, ∠A = 80°. Find ∠C in degrees.',
            a: '100',
            e: 'Opposite angles are supplementary: 180 − 80 = 100.',
            s: ['∠A + ∠C = 180°.', '∠C = 180 − 80 = 100.'],
          }),
        ],
      },
    ],
  },
  {
    title: "Heron's Formula",
    slug: 'herons-formula',
    icon: '📐',
    description: 'Finding the area of a triangle from its three sides.',
    topics: [
      {
        title: "Heron's Formula",
        slug: 'herons-formula',
        summary: 'Semi-perimeter, the formula itself, and when it is the fastest route.',
        lesson: {
          intro:
            'You do not need a height to find the area of a triangle. Heron\'s formula uses only the three side lengths, which makes it the tool of choice whenever no height is given.',
          keyPoints: [
            'First compute the semi-perimeter s = (a + b + c)/2.',
            'Area = √(s(s − a)(s − b)(s − c)).',
            'The formula works for every triangle, including right triangles.',
            'For quadrilaterals, split along a diagonal into two triangles and add.',
          ],
          formulas: ['s = (a + b + c)/2', 'Area = √(s(s − a)(s − b)(s − c))'],
          examples: [
            {
              question: 'Find the area of a triangle with sides 3, 4 and 5.',
              steps: ['s = (3 + 4 + 5)/2 = 6.', 'Area = √(6 × 3 × 2 × 1) = √36 = 6.', 'The area is 6 square units.'],
            },
            {
              question: 'Find the area of a triangle with sides 13, 14 and 15.',
              steps: ['s = 21.', 'Area = √(21 × 8 × 7 × 6) = √7056 = 84.', 'The area is 84 square units.'],
            },
          ],
          mistakes: [
            'Using the perimeter instead of the semi-perimeter.',
            'Forgetting to subtract each side separately inside the root.',
          ],
          summary: 'Half the perimeter, then the product of four numbers under one root.',
        },
        questions: [
          q({
            d: 'Easy',
            p: 'The semi-perimeter of a triangle with sides a, b and c is',
            o: ['(a + b + c)/2', 'a + b + c', '2(a + b + c)', '(a + b − c)/2'],
            a: 'A',
            e: 'The semi-perimeter is half the perimeter.',
          }),
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'Find the area of a triangle with sides 3, 4 and 5.',
            a: '6',
            e: 's = 6, so Area = √(6·3·2·1) = √36 = 6.',
            s: ['s = 6.', 'Area = √(6 × 3 × 2 × 1) = √36 = 6.'],
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Find the area of a triangle with sides 5, 12 and 13.',
            a: '30',
            e: 's = 15, so Area = √(15 × 10 × 3 × 2) = √900 = 30.',
            s: ['s = (5 + 12 + 13)/2 = 15.', 'Area = √(15 × 10 × 3 × 2) = √900 = 30.'],
          }),
          q({
            d: 'Medium',
            p: 'The area of an equilateral triangle with side 6 is',
            o: ['9√3', '6√3', '36√3', '9√2'],
            a: 'A',
            e: 'Area = (√3/4)a² = (√3/4)(36) = 9√3.',
            s: ['Use Area = (√3/4)a².', '(√3/4) × 36 = 9√3.'],
          }),
          q({
            d: 'Hard',
            t: 'numerical',
            p: 'Find the area of a triangle with sides 7, 8 and 9. Give the answer in the form k√5 and enter k.',
            a: '12',
            e: 's = 12, so Area = √(12 × 5 × 4 × 3) = √720 = 12√5. Therefore k = 12.',
            s: ['s = 12.', '12 × 5 × 4 × 3 = 720.', '√720 = √(144 × 5) = 12√5.'],
          }),
          q({
            d: 'Expert',
            t: 'numerical',
            p: 'Find the area of a triangle with sides 13, 14 and 15.',
            a: '84',
            e: 's = 21, so Area = √(21 × 8 × 7 × 6) = √7056 = 84.',
            s: ['s = 21.', 'Product = 21 × 8 × 7 × 6 = 7056.', '√7056 = 84.'],
          }),
        ],
      },
    ],
  },
  {
    title: 'Surface Areas and Volumes',
    slug: 'surface-areas-volumes',
    icon: '📦',
    description: 'Cubes, cuboids, cylinders, cones, spheres and hemispheres.',
    topics: [
      {
        title: 'Cube, Cuboid and Cylinder',
        slug: 'cube-cuboid-cylinder',
        summary: 'The two formulas per solid that cover every Class 9 problem.',
        lesson: {
          intro:
            'Surface area is the total area of the outside of a solid; volume is the space it occupies. Each solid has one formula for each, and most mistakes come from using the wrong one.',
          keyPoints: [
            'Cube: TSA = 6a², volume = a³.',
            'Cuboid: TSA = 2(lb + bh + hl), volume = lbh.',
            'Cylinder: CSA = 2πrh, TSA = 2πr(r + h), volume = πr²h.',
            'Always keep the units consistent — convert everything to the same unit first.',
          ],
          formulas: ['Cube TSA = 6a², V = a³', 'Cuboid TSA = 2(lb + bh + hl), V = lbh', 'Cylinder CSA = 2πrh, TSA = 2πr(r + h), V = πr²h'],
          examples: [
            {
              question: 'Find the total surface area of a cube of side 4 cm.',
              steps: ['TSA = 6a².', '6 × 16 = 96 cm².'],
            },
            {
              question: 'Find the volume of a cylinder with radius 7 cm and height 10 cm.',
              steps: ['V = πr²h.', 'π = 22/7, r² = 49.', 'V = (22/7) × 49 × 10 = 1540 cm³.'],
            },
          ],
          mistakes: [
            'Using πr²h for surface area.',
            'Forgetting that the total surface area of a cylinder includes two circles.',
          ],
          summary: 'Curved surface for the side only; total surface for the side plus the ends.',
        },
        questions: [
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'Find the volume of a cube of side 3 cm.',
            a: '27',
            e: 'V = a³ = 3³ = 27 cm³.',
          }),
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'Find the total surface area of a cube of side 4 cm.',
            a: '96',
            e: 'TSA = 6a² = 6 × 16 = 96 cm².',
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Find the volume of a cylinder with radius 7 cm and height 10 cm. Use π = 22/7.',
            a: '1540',
            e: 'V = πr²h = (22/7)(49)(10) = 1540 cm³.',
            s: ['r² = 49.', 'V = (22/7) × 49 × 10.', 'V = 22 × 7 × 10 = 1540.'],
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'A cuboid measures 5 cm × 4 cm × 3 cm. Find its total surface area.',
            a: '94',
            e: 'TSA = 2(5×4 + 4×3 + 3×5) = 2(20 + 12 + 15) = 2 × 47 = 94 cm².',
            s: ['lb = 20, bh = 12, hl = 15.', 'Sum = 47.', 'TSA = 94.'],
          }),
          q({
            d: 'Hard',
            p: 'The curved surface area of a cylinder is',
            o: ['2πrh', 'πr²h', '2πr(r + h)', 'πrl'],
            a: 'A',
            e: 'Unrolling the curved side gives a rectangle of width 2πr and height h, so CSA = 2πrh.',
          }),
          q({
            d: 'Expert',
            t: 'numerical',
            p: 'The volume of a cone with radius 3 cm and height 6 cm is kπ cm³. Find k.',
            a: '18',
            e: 'V = (1/3)πr²h = (1/3)π(9)(6) = 18π, so k = 18.',
            s: ['V = (1/3)πr²h.', '(1/3) × 9 × 6 = 18.', 'k = 18.'],
          }),
        ],
      },
      {
        title: 'Cone, Sphere and Hemisphere',
        slug: 'cone-sphere-hemisphere',
        summary: 'Slant height, and the three sphere formulas.',
        lesson: {
          intro:
            'A cone adds the slant height l = √(r² + h²) to the picture. A sphere has no flat faces at all, so its surface area and volume formulas involve π in a different way.',
          keyPoints: [
            'Cone: CSA = πrl, TSA = πr(l + r), volume = (1/3)πr²h.',
            'Sphere: TSA = 4πr², volume = (4/3)πr³.',
            'Hemisphere: CSA = 2πr², TSA = 3πr², volume = (2/3)πr³.',
            'Slant height is not the same as the vertical height.',
          ],
          formulas: ['l = √(r² + h²)', 'Sphere V = (4/3)πr³', 'Hemisphere TSA = 3πr²'],
          examples: [
            {
              question: 'Find the volume of a sphere of radius 3 cm in terms of π.',
              steps: ['V = (4/3)πr³.', 'r³ = 27.', 'V = (4/3)π × 27 = 36π cm³.'],
            },
          ],
          mistakes: [
            'Confusing the slant height with the vertical height in the cone formulas.',
            'Using 4πr² for the hemisphere — its curved surface is only 2πr².',
          ],
          summary: 'Cone needs the slant height for surface area and the vertical height for volume.',
        },
        questions: [
          q({
            d: 'Easy',
            p: 'The total surface area of a sphere of radius r is',
            o: ['4πr²', '2πr²', 'πr²', '(4/3)πr³'],
            a: 'A',
            e: 'A sphere has surface area 4πr².',
          }),
          q({
            d: 'Medium',
            p: 'The volume of a sphere of radius 3 cm is',
            o: ['36π cm³', '27π cm³', '12π cm³', '9π cm³'],
            a: 'A',
            e: 'V = (4/3)π(27) = 36π cm³.',
            s: ['r³ = 27.', 'V = (4/3) × 27 π = 36π.'],
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Find the total surface area of a hemisphere of radius 7 cm. Use π = 22/7.',
            a: '462',
            e: 'TSA = 3πr² = 3 × (22/7) × 49 = 462 cm².',
            s: ['TSA = 3πr².', '3 × (22/7) × 49 = 462.'],
          }),
          q({
            d: 'Hard',
            t: 'numerical',
            p: 'A cone has radius 6 cm and height 8 cm. Find its slant height in cm.',
            a: '10',
            e: 'l = √(6² + 8²) = √100 = 10 cm.',
            s: ['l = √(r² + h²).', '√(36 + 64) = √100 = 10.'],
          }),
          q({
            d: 'Expert',
            t: 'numerical',
            p: 'A cone has radius 3 cm and slant height 5 cm. Find its curved surface area in terms of π and enter the coefficient of π.',
            a: '15',
            e: 'CSA = πrl = π × 3 × 5 = 15π cm², so the coefficient is 15.',
            s: ['CSA = πrl.', '3 × 5 = 15.', 'CSA = 15π.'],
          }),
        ],
      },
    ],
  },
  {
    title: 'Statistics',
    slug: 'statistics',
    icon: '📊',
    description: 'Mean, median, mode and reading graphs honestly.',
    topics: [
      {
        title: 'Measures of Central Tendency',
        slug: 'measures-of-central-tendency',
        summary: 'Mean, median and mode — and which one to trust.',
        lesson: {
          intro:
            'A single number can summarise a whole data set, but which number depends on the data. The mean uses every value, the median resists outliers, and the mode shows what appears most often.',
          keyPoints: [
            'Mean = sum of observations / number of observations.',
            'Median is the middle value after the data is arranged in order.',
            'Mode is the value that occurs most often; a data set can have more than one mode or none.',
            'For an even number of observations, the median is the average of the two middle values.',
          ],
          formulas: ['Mean = Σxᵢ / n', 'Median (even n) = (n/2th + (n/2 + 1)th)/2'],
          examples: [
            {
              question: 'Find the mean of 2, 4, 6, 8.',
              steps: ['Sum = 20.', 'n = 4.', 'Mean = 20/4 = 5.'],
            },
            {
              question: 'Find the median of 9, 3, 5, 1, 7.',
              steps: ['Arrange in order: 1, 3, 5, 7, 9.', 'There are 5 values, so the median is the 3rd.', 'Median = 5.'],
            },
          ],
          mistakes: [
            'Taking the median without sorting the data first.',
            'Reporting a mode when every value appears once.',
          ],
          summary: 'Mean divides, median sorts, mode counts.',
        },
        questions: [
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'Find the mean of 2, 4, 6 and 8.',
            a: '5',
            e: 'Sum = 20 and n = 4, so the mean is 5.',
            s: ['Sum = 2 + 4 + 6 + 8 = 20.', 'Mean = 20/4 = 5.'],
          }),
          q({
            d: 'Easy',
            t: 'numerical',
            p: 'Find the median of 9, 3, 5, 1, 7.',
            a: '5',
            e: 'Sorted: 1, 3, 5, 7, 9. The middle value is 5.',
            s: ['Sort: 1, 3, 5, 7, 9.', 'Middle (3rd) value = 5.'],
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Find the mode of 2, 3, 2, 5, 2.',
            a: '2',
            e: '2 appears three times, more than any other value.',
          }),
          q({
            d: 'Medium',
            t: 'numerical',
            p: 'Find the mean of the first five natural numbers.',
            a: '3',
            e: '1 + 2 + 3 + 4 + 5 = 15 and 15/5 = 3.',
          }),
          q({
            d: 'Hard',
            t: 'numerical',
            p: 'The mean of five numbers is 12. Find their sum.',
            a: '60',
            e: 'Sum = mean × n = 12 × 5 = 60.',
          }),
          q({
            d: 'Expert',
            t: 'numerical',
            p: 'Find the class mark of the interval 10–20.',
            a: '15',
            e: 'Class mark = (lower limit + upper limit)/2 = (10 + 20)/2 = 15.',
            s: ['Class mark = (10 + 20)/2.', '= 15.'],
          }),
        ],
      },
    ],
  },
];

const ACHIEVEMENTS = [
  { code: 'first_victory', name: 'First Victory', description: 'Score 60% or better in a session of at least five questions.', icon: '🥇', rule: 'accuracy >= 60 in a completed session with total >= 5' },
  { code: 'hundred_questions', name: '100 Questions Solved', description: 'Answer one hundred questions across any mode.', icon: '💯', rule: 'profiles.attempts >= 100' },
  { code: 'perfect_accuracy', name: 'Perfect Accuracy', description: 'Finish a session of ten or more questions without a single mistake.', icon: '🎯', rule: 'completed session with accuracy = 100 and total >= 10' },
  { code: 'chapter_conqueror', name: 'Chapter Conqueror', description: 'Reach 75% mastery in at least two topics of the same chapter.', icon: '👑', rule: 'two topics in one chapter with mastery >= 75' },
  { code: 'streak_7', name: '7-Day Streak', description: 'Solve at least one question on seven consecutive days.', icon: '🔥', rule: 'attempts on 7 consecutive days' },
  { code: 'ranked_challenger', name: 'Ranked Challenger', description: 'Complete your first Ranked Solo match.', icon: '⚔️', rule: 'completed session with mode = ranked' },
  { code: 'mathematical_master', name: 'Mathematical Master', description: 'Reach player level 10.', icon: '🧠', rule: 'profiles.level >= 10' },
  { code: 'survival_ten', name: 'Survivor X', description: 'Clear stage 10 in Survival mode without a single strike.', icon: '🛡️', rule: 'survival stage >= 10' },
];

const MISSIONS = [
  { code: 'warmup', title: 'Warm-Up Lap', description: 'Answer 10 questions in any mode today.', icon: '🏃', metric: 'questions', target: 10, xp_reward: 30, sort_order: 1 },
  { code: 'sharpshooter', title: 'Sharpshooter', description: 'Get 8 correct answers today.', icon: '🎯', metric: 'correct', target: 8, xp_reward: 40, sort_order: 2 },
  { code: 'explorer', title: 'Chapter Explorer', description: 'Practise two different chapters today.', icon: '🧭', metric: 'chapters', target: 2, xp_reward: 35, sort_order: 3 },
  { code: 'survivor', title: 'Hold The Line', description: 'Reach stage 5 in Survival today.', icon: '🛡️', metric: 'survival', target: 5, xp_reward: 45, sort_order: 4 },
];

const DEMO_STUDENTS = [
  { gamer_tag: 'aisha_codes', avatar: '🦊', xp: 9420, rating: 1688, attempts: 812, correct: 684, bio: 'Polynomials and circles are my thing.' },
  { gamer_tag: 'rohan_9b', avatar: '🦁', xp: 12480, rating: 1912, attempts: 1043, correct: 812, bio: 'Aim: Diamond before boards.' },
  { gamer_tag: 'priya.math', avatar: '⚡', xp: 6120, rating: 1420, attempts: 566, correct: 431, bio: 'Statistics nerd.' },
  { gamer_tag: 'dev_patil', avatar: '🚀', xp: 3890, rating: 1188, attempts: 402, correct: 268, bio: 'Survival mode regular.' },
  { gamer_tag: 'sneha_09', avatar: '🧠', xp: 2740, rating: 1044, attempts: 301, correct: 209, bio: 'Practising Number Systems daily.' },
  { gamer_tag: 'kabir_s', avatar: '🛡️', xp: 1980, rating: 962, attempts: 244, correct: 158, bio: 'Triangles and quadrilaterals.' },
  { gamer_tag: 'meera_k', avatar: '🎯', xp: 1420, rating: 908, attempts: 190, correct: 121, bio: 'New to ranked.' },
  { gamer_tag: 'arjun_g', avatar: '📐', xp: 960, rating: 856, attempts: 138, correct: 82, bio: 'Working on geometry.' },
  { gamer_tag: 'zoya_f', avatar: '🧮', xp: 540, rating: 812, attempts: 96, correct: 51, bio: 'Class 9, chapter 6.' },
  { gamer_tag: 'ishaan_v', avatar: '🔥', xp: 260, rating: 788, attempts: 61, correct: 30, bio: 'Just started.' },
];

async function run() {
  if (process.env.SEED_RESET_CONTENT !== '1') {
    throw new Error('Refusing to replace curriculum data. Set SEED_RESET_CONTENT=1 only for an intentional content reset.');
  }
  console.log('→ clearing curriculum tables');
  for (const t of ['questions', 'lessons', 'topics', 'chapters']) {
    const { error } = await sb.from(t).delete().gt('id', 0);
    if (error) throw error;
  }

  console.log('→ seeding achievements');
  const { error: ea } = await sb.from('achievements').delete().neq('id', -1);
  if (ea) throw ea;
  const { data: achRows, error: eai } = await sb.from('achievements').insert(ACHIEVEMENTS).select();
  if (eai) throw eai;
  console.log(`   ${achRows.length} achievements`);

  console.log('→ seeding missions');
  const { error: em } = await sb.from('missions').delete().neq('id', -1);
  if (em) throw em;
  const { data: missionRows, error: emi } = await sb.from('missions').insert(MISSIONS).select();
  if (emi) throw emi;
  console.log(`   ${missionRows.length} missions`);

  console.log('→ seeding curriculum');
  let qCount = 0;
  let lCount = 0;
  let tCount = 0;

  for (let ci = 0; ci < CURRICULUM.length; ci += 1) {
    const ch = CURRICULUM[ci];
    const { data: chapter, error: ec } = await sb
      .from('chapters')
      .insert({
        school_class: 9,
        subject: 'Mathematics',
        title: ch.title,
        slug: ch.slug,
        description: ch.description,
        icon: ch.icon,
        sort_order: ci + 1,
      })
      .select()
      .single();
    if (ec) throw ec;

    for (let ti = 0; ti < ch.topics.length; ti += 1) {
      const tp = ch.topics[ti];
      const { data: topic, error: et } = await sb
        .from('topics')
        .insert({
          chapter_id: chapter.id,
          title: tp.title,
          slug: tp.slug,
          summary: tp.summary,
          sort_order: ti + 1,
        })
        .select()
        .single();
      if (et) throw et;
      tCount += 1;

      const { error: el } = await sb.from('lessons').insert({
        topic_id: topic.id,
        chapter_id: chapter.id,
        title: tp.lesson.title || tp.title,
        body: tp.lesson,
        read_minutes: 4 + Math.floor(Math.random() * 4),
        sort_order: ti + 1,
      });
      if (el) throw el;
      lCount += 1;

      for (const question of tp.questions) {
        const { error: eq } = await sb.from('questions').insert({
          ...question,
          chapter_id: chapter.id,
          topic_id: topic.id,
          status: 'published',
        });
        if (eq) throw eq;
        qCount += 1;
      }
    }
    console.log(`   ✓ ${ch.title}`);
  }
  console.log(`   ${tCount} topics, ${lCount} lessons, ${qCount} questions`);

  if (process.env.SEED_DEMO_USERS === '1' && process.env.NODE_ENV !== 'production') {
    console.log('→ seeding local-only demo students');
    for (const s of DEMO_STUDENTS) {
    const { data: existing } = await sb.from('profiles').select('id').eq('gamer_tag', s.gamer_tag).maybeSingle();
    if (existing) {
      await sb
        .from('profiles')
        .update({
          xp: s.xp,
          level: Math.floor(Math.sqrt(s.xp / 120)) + 1,
          rating: s.rating,
          attempts: s.attempts,
          correct_answers: s.correct,
          avatar: s.avatar,
          bio: s.bio,
        })
        .eq('id', existing.id);
      continue;
    }
    const { error } = await sb.from('profiles').insert({
      id: crypto.randomUUID(),
      gamer_tag: s.gamer_tag,
      avatar: s.avatar,
      bio: s.bio,
      school_class: 9,
      xp: s.xp,
      level: Math.floor(Math.sqrt(s.xp / 120)) + 1,
      rating: s.rating,
      attempts: s.attempts,
      correct_answers: s.correct,
    });
    if (error) throw error;
  }
    console.log(`   ${DEMO_STUDENTS.length} local-only student profiles ready`);
  } else {
    console.log('→ demo profiles skipped (production-safe default)');
  }

  console.log('\nSeed complete.');
}

run().catch((e) => {
  console.error('SEED FAILED', e);
  process.exit(1);
});
