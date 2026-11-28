"""
Curated interview question sets — MockMate AI.

Why this module exists: interview questions used to be generated from
one generic Groq prompt (temperature 0.7, so repeats were common) or
from a single hard-coded fallback list (always identical). Candidates
therefore saw the same questions in interview after interview.

What it provides: at least 3 genuinely different question sets for
every domain the setup page offers (InterviewSetup.jsx) and every
difficulty (Easy / Medium / Hard). The sets are NOT the same questions
reworded or reordered — each set has its own theme and its own
questions:

    Set 0 — Foundations: core concepts, definitions, how things work.
    Set 1 — Applied: hands-on coding, projects, debugging, scenarios.
    Set 2 — Deep dive: problem-solving, trade-offs, design, judgement.

Each set holds exactly 10 questions (the interview length): an HR
opener, technical questions, a scenario question, and a closing
problem-solving / reflection question.

How sets are used (see interview_generator.py and
question_rotation.py):
  * When Groq is available, the set's `focus` line and three seed
    questions are fed into the prompt, so generation is steered onto
    that set's themes and the model is told not to repeat the seeds
    verbatim.
  * When Groq is unavailable (no key / error / too few questions),
    the curated set is served directly.
  * question_rotation.next_set_index() cycles 0 -> 1 -> 2 -> 0 ...
    across a user's interviews, so consecutive interviews never
    repeat a set.

Domain keys here are deliberately NOT the skill-taxonomy keys:
normalize_domain() in analysis/skill_taxonomy.py collapses
"Full Stack Development", "AI / Machine Learning" and "SQL" to
"general", which would give three different setup domains the same
questions. normalize_question_domain() below keeps all 8 setup
domains distinct; anything unrecognised falls back to "general",
which has its own 3 sets per difficulty.
"""

NUM_SETS = 3
QUESTIONS_PER_SET = 10

# Each set is a (focus, [10 questions]) tuple. `focus` is a short
# theme description used to steer Groq generation for that set.

QUESTION_SETS = {
    "java": {
        "easy": [
            (
                "Java fundamentals: data types, OOP basics, classes and objects, and how Java programs run.",
                [
                    "Tell me about yourself and what first got you interested in learning Java.",
                    "What is Java, and why is it called a platform-independent language?",
                    "Explain the difference between JDK, JRE, and JVM in your own words.",
                    "What are the eight primitive data types in Java, and when would you use int versus long?",
                    "What is the difference between a class and an object? Give a small example.",
                    "Explain the four pillars of OOP - encapsulation, inheritance, polymorphism, and abstraction - with one example each.",
                    "What is the difference between == and .equals() when comparing strings in Java?",
                    "What are access modifiers in Java, and what does each one allow?",
                    "Imagine you are explaining a for loop and an if statement to a classmate who has never coded. How would you explain them?",
                    "What is one Java concept you found difficult at first, and how did you finally understand it?",
                ],
            ),
            (
                "Hands-on Java: writing small programs, using collections and strings, and fixing common errors.",
                [
                    "Walk me through a small Java program you wrote recently - what did it do, and what did you learn from it?",
                    "How would you write a Java program that counts how many times each word appears in a sentence?",
                    "What is a String in Java, and why is it immutable? What problem does that solve?",
                    "How would you reverse a string in Java without using a built-in reverse method?",
                    "Explain the difference between ArrayList and a plain array. When would you pick each one?",
                    "What does static mean in Java? When would you make a method static?",
                    "How do you read input from a user in a console Java program?",
                    "What is a common compile-time error beginners hit in Java, and how do you fix it?",
                    "Suppose your program throws a NullPointerException. How would you track down what caused it?",
                    "Describe a bug you fixed in a Java program. What was the symptom, and how did you find the cause?",
                ],
            ),
            (
                "Thinking in Java: problem-solving with OOP, comparing approaches, and reasoning about code behaviour.",
                [
                    "If you had to teach Java to a friend in one week, what topics would you cover first and why?",
                    "Why do you think Java is still widely used for large applications today?",
                    "Compare inheritance and interfaces in Java. When would you use an interface instead of a parent class?",
                    "What happens, step by step, when you run java HelloWorld on the command line?",
                    "Explain method overloading versus method overriding. How would you demonstrate each?",
                    "What is the difference between a while loop and a do-while loop, and when does that difference matter?",
                    "How would you decide whether to store data in an ArrayList or a HashMap for a small student-record program?",
                    "What is garbage collection in Java, and why does a programmer not need to free memory manually?",
                    "A teammate says their Java code compiles but gives the wrong output. What is your step-by-step approach to help them?",
                    "If you could redesign one thing about Java to make it easier for beginners, what would it be and why?",
                ],
            ),
        ],
        "medium": [
            (
                "Core Java at interview depth: OOP design, collections, exception handling, and memory.",
                [
                    "Introduce yourself and describe the most substantial Java project you have built so far.",
                    "Explain how HashMap works internally in Java - hashing, buckets, and what happens on a collision.",
                    "What is the difference between ArrayList and LinkedList, and how does that affect performance for insertions versus lookups?",
                    "How do checked and unchecked exceptions differ in Java, and when should you create a custom exception?",
                    "Explain the equals() and hashCode() contract. What breaks if you override one but not the other?",
                    "What is the difference between an abstract class and an interface in modern Java, and when would you choose each?",
                    "Describe the Java memory model at a high level: stack versus heap, and where objects and references live.",
                    "What are generics in Java, and what problem do they solve? What is type erasure?",
                    "Suppose you are building a library management system in Java. Which classes would you create, and how would they relate to each other?",
                    "Tell me about a Java concept you misunderstood for a long time. What finally made it click?",
                ],
            ),
            (
                "Building with Java: collections in practice, streams, file handling, and debugging real code.",
                [
                    "Walk me through a Java project where you had to choose the right data structure. What did you choose and why?",
                    "How would you use Java streams to filter a list of students and find the top three scorers?",
                    "Explain how you would read a CSV file in Java and handle a malformed line without crashing the program.",
                    "What is the difference between StringBuilder and StringBuffer, and when does it matter?",
                    "How would you sort a list of custom objects, say Employee records, by salary and then by name?",
                    "Describe how try-with-resources works and why it is better than closing streams manually in a finally block.",
                    "What is multithreading in Java, and how would you explain a race condition to a junior developer?",
                    "How do you debug a Java program that works on your machine but fails on a teammate's machine?",
                    "You are given a slow method that searches a list of a million records. How would you find the bottleneck and improve it?",
                    "Describe a time you refactored Java code to make it cleaner. What did you change, and what improved?",
                ],
            ),
            (
                "Java design thinking: concurrency, JVM behaviour, design patterns, and trade-offs.",
                [
                    "If you joined a team maintaining a large Java codebase, how would you get up to speed in your first two weeks?",
                    "Compare HashMap and ConcurrentHashMap. When is ConcurrentHashMap necessary, and what does it cost?",
                    "What is a deadlock in Java? How would you recognise one, and how would you prevent it?",
                    "Explain the difference between synchronized methods and synchronized blocks. When would you prefer a block?",
                    "What happens during garbage collection in the JVM, and what is the difference between minor and major collections?",
                    "Describe the Singleton pattern in Java. What can go wrong with a naive implementation in a multithreaded program?",
                    "How would you design a simple caching layer in Java? What would you store, when would entries expire, and how would you keep it thread-safe?",
                    "What trade-offs do you consider when choosing between an ArrayList, a HashSet, and a TreeMap for a feature?",
                    "A production Java service is running out of memory. What steps would you take to diagnose it?",
                    "What is the most interesting Java feature or API you have learned recently, and where would you use it?",
                ],
            ),
        ],
        "hard": [
            (
                "Advanced Java internals: JVM, concurrency primitives, and the collections framework under the hood.",
                [
                    "Introduce yourself and describe the hardest technical problem you have solved with Java.",
                    "Explain how the JVM executes bytecode, and what the JIT compiler does to make it faster.",
                    "How does ConcurrentHashMap achieve thread safety without locking the whole map? Explain striped locking and CAS.",
                    "What is the Java Memory Model's happens-before relationship, and why does it matter for visibility between threads?",
                    "Compare synchronized, ReentrantLock, and StampedLock. When would you choose each?",
                    "How does HashMap behave when many keys collide in the same bucket, and why did Java 8 change that behaviour?",
                    "Explain class loading in Java: what is the delegation model, and when would you write a custom class loader?",
                    "What is the difference between weak, soft, and phantom references, and where is each used in practice?",
                    "Design a thread-safe bounded queue in Java from scratch. Which primitives would you use and why?",
                    "What is a problem in Java you still find genuinely hard, and how are you working on it?",
                ],
            ),
            (
                "Production Java: performance tuning, concurrency bugs, and building reliable services.",
                [
                    "Tell me about a Java system you built or studied that had to handle many users at once. How was it structured?",
                    "How would you diagnose and fix a thread leak in a long-running Java application?",
                    "Explain how you would implement rate limiting for an API in Java, and what happens under a sudden traffic spike.",
                    "What is backpressure, and how would you handle a fast producer and a slow consumer in Java?",
                    "How do you profile a Java application to find a CPU hotspot? Which tools and metrics would you look at?",
                    "Describe how you would write a connection pool for a database in Java. What can go wrong if it is misconfigured?",
                    "How would you make a Java service resilient to a downstream service failing - timeouts, retries, and circuit breakers?",
                    "Your Java service's p99 latency suddenly doubled after a deploy. Walk me through your investigation.",
                    "How would you design an idempotent payment-processing endpoint in Java so a retried request never charges twice?",
                    "Describe a production incident you have read about or experienced. What was the root cause, and what would you change?",
                ],
            ),
            (
                "Java architecture: designing scalable systems, distributed problems, and engineering trade-offs.",
                [
                    "How do you approach learning a large, unfamiliar Java codebase before changing it?",
                    "Design a URL shortener in Java. Walk through your API, storage, and how you would handle millions of links.",
                    "Compare a monolithic Java application with microservices. What pushes you toward one or the other?",
                    "How would you handle distributed transactions across two Java services without a shared database?",
                    "Explain eventual consistency. Where would you accept it in a system, and where would you refuse?",
                    "How would you design caching for a read-heavy Java service - what do you cache, how do you invalidate, and what breaks when the cache is empty?",
                    "What is the difference between horizontal and vertical scaling for a Java backend, and what limits each?",
                    "Design a notification system that delivers millions of messages in Java. How do you guarantee delivery without duplicates?",
                    "A Java service must stay up during a database migration that renames a column. How would you plan the rollout?",
                    "If you were the tech lead for a new Java product, what would you decide first - framework, data model, or deployment - and why?",
                ],
            ),
        ],
    },
    "python": {
        "easy": [
            (
                "Python fundamentals: data types, control flow, functions, and how Python runs code.",
                [
                    "Tell me about yourself and why you chose to learn Python.",
                    "What is Python, and what makes it different from a compiled language like Java?",
                    "Explain the difference between a list, a tuple, and a set in Python. When would you use each?",
                    "What are Python's basic data types, and how do you convert between them?",
                    "How do if, elif, and else work in Python? Give a small example.",
                    "What is a function in Python, and what is the difference between a parameter and an argument?",
                    "Explain the difference between == and is in Python.",
                    "What is a dictionary in Python, and how would you use one to store student marks?",
                    "Imagine explaining a for loop to someone who has never programmed. How would you explain it using a real-life example?",
                    "What is one Python topic you found confusing at first, and how did you get comfortable with it?",
                ],
            ),
            (
                "Writing Python: small programs, string and list handling, files, and fixing errors.",
                [
                    "Walk me through a small Python script you wrote recently - what did it do?",
                    "How would you write a Python program that finds the largest number in a list without using max()?",
                    "What is string slicing in Python? Show how you would get the first three characters of a word.",
                    "How do you open and read a text file in Python, and what happens if the file does not exist?",
                    "Explain list comprehension with an example. Why do Python developers like it?",
                    "What is the difference between append() and extend() for a list?",
                    "How would you count how many times each letter appears in a sentence using Python?",
                    "What is an exception in Python, and how do you handle one with try and except?",
                    "Your Python program crashes with a NameError. What does that mean, and how would you fix it?",
                    "Describe a bug you fixed in a Python program. How did you find it?",
                ],
            ),
            (
                "Thinking in Python: choosing the right structure, reasoning about code, and comparing approaches.",
                [
                    "If you had to teach Python to a friend in one week, which topics would you cover first and why?",
                    "Why do you think Python is so popular for beginners and for data work?",
                    "When would you use a list, and when would you use a dictionary, to store the same information?",
                    "What happens step by step when you run python main.py?",
                    "Explain the difference between a while loop and a for loop. When would you pick each?",
                    "How would you decide whether to write a piece of logic as a function or just inline in your script?",
                    "What is the difference between local and global variables in Python, and why do developers usually avoid globals?",
                    "What does it mean for Python to be dynamically typed? What is one advantage and one risk?",
                    "A classmate's Python code runs but gives the wrong answer. How would you help them find the mistake?",
                    "If you could add one feature to Python to help beginners, what would it be and why?",
                ],
            ),
        ],
        "medium": [
            (
                "Core Python at interview depth: OOP, decorators, generators, and how Python manages memory.",
                [
                    "Introduce yourself and describe the most substantial Python project you have built.",
                    "Explain how Python dictionaries work internally, and why dictionary keys must be hashable.",
                    "What are decorators in Python, and how would you write one that logs how long a function takes?",
                    "Explain the difference between a list, a generator, and an iterator. When would a generator save memory?",
                    "How does Python's garbage collection work, and what are reference cycles?",
                    "What is the difference between a class method, a static method, and an instance method?",
                    "Explain inheritance and method resolution order (MRO) in Python with a small example.",
                    "What are *args and **kwargs, and when would you use them?",
                    "Suppose you are building a quiz app in Python. How would you organise the code into classes and modules?",
                    "Tell me about a Python concept you misunderstood for a long time. What made it click?",
                ],
            ),
            (
                "Building with Python: APIs, files, data handling, testing, and debugging real programs.",
                [
                    "Walk me through a Python project where you fetched data from an API. How did you handle errors and bad responses?",
                    "How would you use Python to read a CSV file, clean the data, and compute the average of one column?",
                    "What is a virtual environment in Python, and why should every project have one?",
                    "How would you write unit tests for a Python function using pytest? Give an example.",
                    "Explain the difference between requests.get() and opening a URL with urllib. Which do you prefer and why?",
                    "How do you handle a JSON file in Python - reading it, changing it, and writing it back safely?",
                    "What is the GIL in Python, and how does it affect multithreading?",
                    "How would you debug a Python program that works on small input but is very slow on large input?",
                    "You need to process a 2 GB log file in Python without loading it all into memory. How would you do it?",
                    "Describe a time you refactored Python code. What did you change and what improved?",
                ],
            ),
            (
                "Python design thinking: concurrency, performance trade-offs, and structuring larger programs.",
                [
                    "If you joined a team maintaining a large Python codebase, how would you get up to speed in your first two weeks?",
                    "Compare threading, multiprocessing, and asyncio in Python. Which would you pick for an I/O-heavy task, and why?",
                    "What is the difference between a shallow copy and a deep copy, and when does it cause a real bug?",
                    "How would you design a simple caching layer in Python? What would you cache, and when would you invalidate it?",
                    "Explain what happens when two threads modify the same list in Python. Is it safe, and why or why not?",
                    "Describe how you would structure a Flask REST API: routes, services, and where the database logic lives.",
                    "What trade-offs do you consider when choosing between a list, a set, and a dict for a lookup-heavy feature?",
                    "How would you speed up a slow Python data-processing script? What would you measure first?",
                    "A Python service in production starts using more and more memory over days. How would you diagnose it?",
                    "What is the most interesting Python library or feature you have learned recently, and where would you use it?",
                ],
            ),
        ],
        "hard": [
            (
                "Advanced Python internals: the GIL, metaclasses, descriptors, and the import system.",
                [
                    "Introduce yourself and describe the hardest technical problem you have solved with Python.",
                    "Explain the GIL in depth: what it protects, and why CPU-bound threads in Python do not run in parallel.",
                    "What are metaclasses in Python, and when would you actually need one?",
                    "How does Python resolve attribute access - instance dict, class, descriptors - and in what order?",
                    "Explain how asyncio's event loop works, and what makes a function awaitable.",
                    "What is the difference between __init__ and __new__, and when would you override __new__?",
                    "How does Python's import system find and load a module, and what is sys.path?",
                    "Explain closures and late binding in Python. Why does a loop variable inside a lambda surprise beginners?",
                    "Design a thread-safe LRU cache in Python from scratch. Which primitives would you use?",
                    "What is a problem in Python you still find genuinely hard, and how are you working on it?",
                ],
            ),
            (
                "Production Python: performance, reliability, async systems, and debugging at scale.",
                [
                    "Tell me about a Python system you built or studied that had to handle many users or a lot of data. How was it structured?",
                    "How would you profile a slow Python application and decide whether the bottleneck is CPU, I/O, or memory?",
                    "Explain how you would implement a background job queue in Python, and how you would make sure no job is lost.",
                    "What is connection pooling, and why does a Python web app need it when talking to a database?",
                    "How do you handle secrets and configuration in a Python service across development and production?",
                    "Describe how you would add rate limiting to a Flask API, and what should happen when the limit is hit.",
                    "Your Python service's response time doubled after a deploy. Walk me through your investigation.",
                    "How would you design an idempotent webhook handler in Python so a retried delivery never applies twice?",
                    "What strategies would you use to make a Python data pipeline restart safely halfway through a large job?",
                    "Describe a production incident you have read about or experienced. What was the root cause, and what would you change?",
                ],
            ),
            (
                "Python architecture: designing scalable systems, distributed problems, and engineering trade-offs.",
                [
                    "How do you approach learning a large, unfamiliar Python codebase before changing it?",
                    "Design a URL shortener in Python. Walk through your API, storage, and how you would handle millions of links.",
                    "Compare a monolithic Python application with microservices. What pushes you toward one or the other?",
                    "How would you handle a task that is too slow in Python - rewrite it, parallelise it, or move it to another language?",
                    "Explain eventual consistency. Where would you accept it in a system, and where would you refuse?",
                    "How would you design caching for a read-heavy Python service - what do you cache, how do you invalidate, and what breaks when the cache is empty?",
                    "What is the difference between horizontal and vertical scaling for a Python backend, and what limits each?",
                    "Design a notification system that delivers millions of messages. How do you guarantee delivery without duplicates?",
                    "A Python service must stay up during a database migration that renames a column. How would you plan the rollout?",
                    "If you were the tech lead for a new Python product, what would you decide first - framework, data model, or deployment - and why?",
                ],
            ),
        ],
    },
    "javascript": {
        "easy": [
            (
                "JavaScript fundamentals: variables, data types, functions, and how JS runs in the browser.",
                [
                    "Tell me about yourself and what first got you interested in JavaScript.",
                    "What is JavaScript, and how is it different from HTML and CSS?",
                    "Explain the difference between var, let, and const. When would you use each?",
                    "What are JavaScript's basic data types, and how do you check the type of a value?",
                    "What is a function in JavaScript, and what is the difference between a function declaration and an arrow function?",
                    "How do if statements and loops work in JavaScript? Give a small example.",
                    "What is an array in JavaScript, and how would you add and remove items from one?",
                    "What is an object in JavaScript, and how would you store a person's name and age in one?",
                    "Imagine explaining console.log() and debugging to someone new. How would you explain them?",
                    "What is one JavaScript topic you found confusing at first, and how did you get comfortable with it?",
                ],
            ),
            (
                "Writing JavaScript: DOM manipulation, events, strings and arrays, and fixing common errors.",
                [
                    "Walk me through a small JavaScript project you built recently - what did it do?",
                    "How would you change the text of a heading on a web page when a button is clicked?",
                    "What is the DOM, and how do you select an element by its id in JavaScript?",
                    "How would you loop through an array of names and display each one on a page?",
                    "Explain the difference between == and === in JavaScript with an example.",
                    "What is an event listener, and how would you use one to respond to a form submission?",
                    "How do you join an array of words into a single sentence in JavaScript?",
                    "What is undefined versus null in JavaScript, and when does each appear?",
                    "Your web page's button does nothing when clicked. How would you find out why?",
                    "Describe a bug you fixed in a JavaScript program. How did you find it?",
                ],
            ),
            (
                "Thinking in JavaScript: scope, types, comparing approaches, and reasoning about code.",
                [
                    "If you had to teach JavaScript to a friend in one week, which topics would you cover first and why?",
                    "Why do you think JavaScript is the most widely used language on the web?",
                    "When would you use an array, and when would you use an object, to store the same information?",
                    "What happens step by step when a browser loads a page with a script tag?",
                    "Explain the difference between a for loop and a while loop. When would you pick each?",
                    "What is scope in JavaScript, and what is the difference between a global and a local variable?",
                    "What does it mean that JavaScript is dynamically typed? What is one advantage and one risk?",
                    "How would you decide whether to write a piece of logic as a function or repeat the code inline?",
                    "A classmate's JavaScript code runs but shows the wrong result on the page. How would you help them find the mistake?",
                    "If you could change one thing about JavaScript to make it easier for beginners, what would it be and why?",
                ],
            ),
        ],
        "medium": [
            (
                "Core JavaScript at interview depth: closures, the event loop, promises, and this.",
                [
                    "Introduce yourself and describe the most substantial JavaScript project you have built.",
                    "Explain closures in JavaScript with an example. Where are they useful in real code?",
                    "How does the JavaScript event loop work, and what is the difference between the call stack and the task queue?",
                    "What is a promise, and how do .then(), .catch(), and async/await relate to each other?",
                    "Explain the difference between == and ===, and how type coercion can surprise you.",
                    "What is this in JavaScript, and how does its value change between a normal function and an arrow function?",
                    "How does prototypal inheritance work in JavaScript, and how is it different from class-based inheritance?",
                    "What are map, filter, and reduce? Give one practical example of each.",
                    "Suppose you are building a to-do app in JavaScript. How would you organise the code so it stays maintainable?",
                    "Tell me about a JavaScript concept you misunderstood for a long time. What made it click?",
                ],
            ),
            (
                "Building with JavaScript: fetching data, handling events, modules, and debugging real apps.",
                [
                    "Walk me through a JavaScript project where you fetched data from an API. How did you handle loading and errors?",
                    "How would you use fetch() to get JSON data and display it on a page? What can go wrong?",
                    "What is event delegation, and why is it better than adding a listener to every list item?",
                    "How do ES modules work, and why do developers split code into modules?",
                    "Explain the difference between localStorage and sessionStorage. When would you use each?",
                    "How would you debounce a search input so it does not fire an API call on every keystroke?",
                    "What is JSON, and how do JSON.stringify() and JSON.parse() work?",
                    "How do you debug a JavaScript app where the page loads but the data never appears?",
                    "You need to sort a list of products by price and filter out the ones that are out of stock. How would you do it?",
                    "Describe a time you refactored JavaScript code. What did you change and what improved?",
                ],
            ),
            (
                "JavaScript design thinking: async patterns, performance, state, and trade-offs.",
                [
                    "If you joined a team maintaining a large JavaScript codebase, how would you get up to speed in your first two weeks?",
                    "Compare callbacks, promises, and async/await. Which would you pick for a chain of three API calls, and why?",
                    "What is a race condition in JavaScript, and can it happen even though JavaScript is single-threaded?",
                    "How would you design a simple state management approach for a small app without a library?",
                    "Explain what happens when you call an async function that awaits a slow network request. What is the page doing meanwhile?",
                    "How would you handle errors consistently across a JavaScript app - network failures, bad data, and user mistakes?",
                    "What trade-offs do you consider when choosing between storing data in memory, localStorage, or fetching it fresh each time?",
                    "How would you find and fix a memory leak in a long-running single-page app?",
                    "A web page feels slow when a list grows to thousands of items. How would you diagnose and improve it?",
                    "What is the most interesting JavaScript feature or API you have learned recently, and where would you use it?",
                ],
            ),
        ],
        "hard": [
            (
                "Advanced JavaScript internals: the event loop, microtasks, prototypes, and the module system.",
                [
                    "Introduce yourself and describe the hardest technical problem you have solved with JavaScript.",
                    "Explain the event loop in depth: macrotasks versus microtasks, and the exact order in which promises and setTimeout callbacks run.",
                    "How does the this keyword behave in strict mode versus sloppy mode, and inside a class?",
                    "What are generators in JavaScript, and how do they relate to async/await under the hood?",
                    "Explain how prototypal inheritance works: what happens when you access a property that is not on the object itself?",
                    "What is the difference between a Map and a plain object, and when does it matter for performance or correctness?",
                    "How does the JavaScript engine optimise hot code, and what is a deoptimisation?",
                    "Explain the difference between Object.freeze(), Object.seal(), and Object.preventExtensions().",
                    "Design a small event emitter in JavaScript from scratch. How would you support once() and removing listeners?",
                    "What is a problem in JavaScript you still find genuinely hard, and how are you working on it?",
                ],
            ),
            (
                "Production JavaScript: performance, reliability, and debugging complex frontend systems.",
                [
                    "Tell me about a JavaScript system you built or studied that had to handle many users. How was it structured?",
                    "How would you diagnose a page that freezes for a few seconds when a user clicks a button?",
                    "Explain how you would implement infinite scroll without making the page slow or fetching the same data twice.",
                    "What is the difference between debouncing and throttling, and where would you use each in a real app?",
                    "How do you handle a flaky network in a frontend app - retries, offline state, and optimistic updates?",
                    "Describe how you would add client-side caching for API responses, and how you would invalidate it.",
                    "Your app's bundle size has grown large and the first load is slow. How would you find the cause and fix it?",
                    "How would you design a real-time feature, like live comments, in JavaScript? Compare polling with WebSockets.",
                    "A user reports that the app works in Chrome but breaks in Safari. How would you investigate?",
                    "Describe a production incident you have read about or experienced. What was the root cause, and what would you change?",
                ],
            ),
            (
                "JavaScript architecture: designing scalable frontends, state, and engineering trade-offs.",
                [
                    "How do you approach learning a large, unfamiliar JavaScript codebase before changing it?",
                    "Design a chat application frontend in JavaScript. How would you structure state, messages, and real-time updates?",
                    "Compare a single-page app with server-rendered pages. What pushes you toward one or the other?",
                    "How would you handle authentication state in a JavaScript app - login, token expiry, and protected routes?",
                    "Explain how you would design an offline-first app that syncs when the network returns. What conflicts can arise?",
                    "How would you design a component library so many teams can reuse the same buttons, forms, and modals?",
                    "What is the difference between client-side and server-side rendering, and what limits each?",
                    "Design a search-as-you-type feature for a catalogue of a million products. How do you keep it fast and correct?",
                    "A frontend must keep working while the backend API changes its response shape. How would you plan the rollout?",
                    "If you were the tech lead for a new JavaScript product, what would you decide first - framework, data model, or deployment - and why?",
                ],
            ),
        ],
    },
    "react": {
        "easy": [
            (
                "React fundamentals: components, JSX, props, and rendering.",
                [
                    "Tell me about yourself and what first got you interested in React.",
                    "What is React, and why do developers use it instead of plain JavaScript for user interfaces?",
                    "What is JSX, and how is it different from HTML?",
                    "What is a component in React, and how would you split a simple profile page into components?",
                    "Explain props in React. How does data flow from a parent component to a child?",
                    "What is state in React, and how is it different from props?",
                    "How do you render a list of items in React, and why does each item need a key?",
                    "What happens when state changes in a React component?",
                    "Imagine explaining components to someone who only knows HTML. How would you explain them?",
                    "What is one React topic you found confusing at first, and how did you get comfortable with it?",
                ],
            ),
            (
                "Writing React: handling events, forms, conditional rendering, and fixing common mistakes.",
                [
                    "Walk me through a small React app you built recently - what did it do?",
                    "How would you build a counter app in React with a button that increases the number?",
                    "What is useState, and how would you use it to store what a user types in an input?",
                    "How do you show or hide a section of a page in React based on a button click?",
                    "How would you handle a form submission in React without reloading the page?",
                    "What is the difference between a controlled and an uncontrolled input in React?",
                    "How would you display a message like No items found when a list is empty?",
                    "What is a common mistake beginners make with state updates in React, and how do you avoid it?",
                    "Your React app shows a blank page with no error message. How would you find out why?",
                    "Describe a bug you fixed in a React app. How did you find it?",
                ],
            ),
            (
                "Thinking in React: component design, data flow, and comparing approaches.",
                [
                    "If you had to teach React to a friend in one week, which topics would you cover first and why?",
                    "Why do you think React became the most popular frontend library?",
                    "When would you split a component into smaller components, and when would you keep it as one?",
                    "What happens step by step when a React app first loads in the browser?",
                    "Explain the difference between props and state with a real example from an app you built.",
                    "How would you decide whether a piece of data belongs in state or can just be a plain variable?",
                    "What is the difference between a functional component and a class component, and which do developers use today?",
                    "How would you pass data between two components that are not parent and child?",
                    "A classmate's React component re-renders too often and feels slow. How would you help them find the cause?",
                    "If you could change one thing about React to make it easier for beginners, what would it be and why?",
                ],
            ),
        ],
        "medium": [
            (
                "Core React at interview depth: hooks, effects, state updates, and the render cycle.",
                [
                    "Introduce yourself and describe the most substantial React app you have built.",
                    "Explain the rules of hooks in React. Why can you not call a hook inside a loop or a condition?",
                    "How does useEffect work, and what is the cleanup function for? Give a practical example.",
                    "What is the difference between useState and useRef? When would you use each?",
                    "Explain how React decides whether to re-render a component, and what causes unnecessary re-renders.",
                    "What is the difference between useMemo and useCallback, and when do they actually help?",
                    "How does the virtual DOM work, and how is it different from updating the real DOM directly?",
                    "What is prop drilling, and what are two ways to avoid it?",
                    "Suppose you are building a dashboard with filters, a table, and a chart. How would you organise the components and state?",
                    "Tell me about a React concept you misunderstood for a long time. What made it click?",
                ],
            ),
            (
                "Building with React: fetching data, forms, routing, and debugging real apps.",
                [
                    "Walk me through a React app where you fetched data from an API. How did you handle loading and error states?",
                    "How would you fetch data when a component mounts, and how do you avoid updating state after it unmounts?",
                    "What is the Context API in React, and when would you use it instead of passing props?",
                    "How would you build a multi-step form in React, keeping the data from each step?",
                    "Explain how routing works in a React app. How do you protect a page so only logged-in users see it?",
                    "How do you handle a form with many fields in React without writing a handler for each one?",
                    "What is a custom hook, and how would you write one that tracks the window width?",
                    "How do you debug a React app where the UI shows old data after the state has changed?",
                    "You need to show a list of a thousand items in React without making the page slow. How would you do it?",
                    "Describe a time you refactored a React app. What did you change and what improved?",
                ],
            ),
            (
                "React design thinking: state architecture, performance, and trade-offs.",
                [
                    "If you joined a team maintaining a large React codebase, how would you get up to speed in your first two weeks?",
                    "Compare useState, useReducer, and a state library like Redux. Which would you pick for a complex form, and why?",
                    "What is the difference between lifting state up and keeping state local to a component?",
                    "How would you design a theme switcher (dark/light mode) in React so every component updates at once?",
                    "Explain what happens when a parent re-renders. Do the children always re-render, and how can you prevent it?",
                    "How would you handle errors in a React app so one broken component does not crash the whole page?",
                    "What trade-offs do you consider when choosing between fetching data in each component versus a central data layer?",
                    "How would you find and fix a React app that re-renders the whole page on every keystroke?",
                    "A React app feels slow on a low-end phone. What would you measure first, and what would you optimise?",
                    "What is the most interesting React feature or pattern you have learned recently, and where would you use it?",
                ],
            ),
        ],
        "hard": [
            (
                "Advanced React internals: reconciliation, concurrent rendering, and hook mechanics.",
                [
                    "Introduce yourself and describe the hardest technical problem you have solved with React.",
                    "Explain React's reconciliation algorithm: how does it decide which DOM nodes to update when state changes?",
                    "How does useEffect differ from useLayoutEffect, and when does the difference cause a visible flicker?",
                    "What are React Server Components, and how do they differ from traditional client components?",
                    "Explain how concurrent rendering works in React 18 and what useTransition is for.",
                    "What is the difference between a controlled and uncontrolled component at a deeper level, and what bugs does each cause?",
                    "How does React's key prop affect reconciliation, and what goes wrong when you use an array index as a key?",
                    "Explain the difference between useMemo, useCallback, and React.memo. When do they hurt instead of help?",
                    "Design a small state management solution in React from scratch using Context and useReducer. What are its limits?",
                    "What is a problem in React you still find genuinely hard, and how are you working on it?",
                ],
            ),
            (
                "Production React: performance, reliability, and debugging complex apps.",
                [
                    "Tell me about a React system you built or studied that had to handle many users. How was it structured?",
                    "How would you diagnose a React app that becomes slower the longer a user stays on the page?",
                    "Explain how code splitting works in React, and how you would decide what to split.",
                    "What is the difference between lazy loading a route and lazy loading a component inside a page?",
                    "How do you handle a flaky API in a React app - retries, cached data, and what the user sees meanwhile?",
                    "Describe how you would add optimistic updates to a React app, and how you would roll back when the request fails.",
                    "Your React app's bundle is large and the first paint is slow. How would you find the cause and fix it?",
                    "How would you design a real-time dashboard in React that updates every second without re-rendering everything?",
                    "A user reports that the app works on desktop but breaks on mobile. How would you investigate?",
                    "Describe a production incident you have read about or experienced. What was the root cause, and what would you change?",
                ],
            ),
            (
                "React architecture: designing scalable frontends, shared state, and engineering trade-offs.",
                [
                    "How do you approach learning a large, unfamiliar React codebase before changing it?",
                    "Design a chat application in React. How would you structure components, state, and real-time updates?",
                    "Compare a single-page React app with a server-rendered React app. What pushes you toward one or the other?",
                    "How would you handle authentication state in React - login, token expiry, and protected routes?",
                    "Explain how you would design an offline-first React app that syncs when the network returns. What conflicts can arise?",
                    "How would you design a reusable component library so many teams can share the same buttons, forms, and modals?",
                    "What is the difference between client-side and server-side rendering in React, and what limits each?",
                    "Design a search-as-you-type feature in React for a catalogue of a million products. How do you keep it fast and correct?",
                    "A React frontend must keep working while the backend API changes its response shape. How would you plan the rollout?",
                    "If you were the tech lead for a new React product, what would you decide first - framework, data model, or deployment - and why?",
                ],
            ),
        ],
    },
    "fullstack": {
        "easy": [
            (
                "Full-stack fundamentals: how frontend and backend connect, HTTP, and APIs.",
                [
                    "Tell me about yourself and what first got you interested in full-stack development.",
                    "What does full stack mean, and what are the main layers of a web application?",
                    "Explain what happens step by step when you type a website address and press Enter.",
                    "What is HTTP, and what is the difference between a GET and a POST request?",
                    "What is an API, and how does a frontend use one to get data from a backend?",
                    "What is the difference between a frontend and a backend developer's work?",
                    "What is a database, and why does a web app need one instead of storing everything in files?",
                    "What is JSON, and why is it used to send data between frontend and backend?",
                    "Imagine explaining a website to someone who has never built one. How would you explain the roles of the browser, the server, and the database?",
                    "What is one full-stack topic you found confusing at first, and how did you get comfortable with it?",
                ],
            ),
            (
                "Building full-stack: forms, fetching data, and connecting a frontend to a backend.",
                [
                    "Walk me through a small full-stack project you built recently - what did each part do?",
                    "How would you build a simple form that saves what a user types into a database?",
                    "What is fetch() in JavaScript, and how would you use it to load data from your own backend?",
                    "How would you show a loading message while the frontend waits for the backend to respond?",
                    "Explain the difference between a static website and a web application.",
                    "What is a REST API endpoint, and how would you design one that returns a list of students?",
                    "How do you run a backend server on your own computer while developing?",
                    "What is a common error you get when the frontend and backend are not connected properly, and how do you fix it?",
                    "Your form submits but nothing is saved in the database. How would you find out where it broke?",
                    "Describe a bug you fixed in a full-stack project. How did you find it?",
                ],
            ),
            (
                "Thinking full-stack: choosing layers, data flow, and comparing approaches.",
                [
                    "If you had to teach full-stack development to a friend in one week, which topics would you cover first and why?",
                    "Why do you think full-stack developers are in demand even though specialists exist?",
                    "When would you store data in the browser, and when must it live in the backend database?",
                    "What happens step by step when a user logs in to a website?",
                    "Explain the difference between a SQL database and a NoSQL database in simple terms.",
                    "How would you decide whether a feature's logic belongs in the frontend or the backend?",
                    "What is the difference between a web server and an application server?",
                    "How would you explain the idea of a request-response cycle to a beginner?",
                    "A classmate's app works locally but breaks when they show it to someone else. What would you check first?",
                    "If you could change one thing about how web apps are built to make them easier for beginners, what would it be and why?",
                ],
            ),
        ],
        "medium": [
            (
                "Core full-stack at interview depth: REST design, auth, databases, and state across layers.",
                [
                    "Introduce yourself and describe the most substantial full-stack project you have built.",
                    "Explain REST in your own words. What makes an API RESTful, and what is a resource?",
                    "How does authentication work in a web app - sessions versus JWT tokens, and the trade-offs of each?",
                    "What is the difference between SQL and NoSQL databases, and how do you choose between them?",
                    "Explain what a CORS error is, why browsers enforce it, and how you fix it on the backend.",
                    "How would you design the database tables for a simple blog with users, posts, and comments?",
                    "What is the difference between a PUT and a PATCH request, and when would you use each?",
                    "How does the frontend know whether a user is logged in after a page refresh?",
                    "Suppose you are building a task manager with a React frontend and a Python backend. How would you split the work between them?",
                    "Tell me about a full-stack concept you misunderstood for a long time. What made it click?",
                ],
            ),
            (
                "Building full-stack: APIs, validation, error handling, and debugging across layers.",
                [
                    "Walk me through a full-stack project where you designed the API yourself. How did you choose the endpoints?",
                    "How would you validate user input on both the frontend and the backend, and why is backend validation essential?",
                    "What status codes would you return for a successful creation, a missing resource, and a validation failure?",
                    "How do you handle errors so the frontend shows a helpful message instead of crashing?",
                    "Explain how you would upload a file from a React form to a backend and store it.",
                    "How would you implement pagination for a list of a thousand records, on both the backend and the frontend?",
                    "What is an environment variable, and why do you never commit API keys to a repository?",
                    "How do you debug a bug when you are not sure whether it is in the frontend, the backend, or the database?",
                    "You need to add a search feature to your app. How would you implement it end to end?",
                    "Describe a time you refactored a full-stack app. What did you change and what improved?",
                ],
            ),
            (
                "Full-stack design thinking: data modelling, performance, and trade-offs across layers.",
                [
                    "If you joined a team maintaining a large full-stack codebase, how would you get up to speed in your first two weeks?",
                    "Compare storing uploaded files in the database versus on disk or object storage. Which would you pick and why?",
                    "How would you design a notification feature end to end - database, backend, and frontend?",
                    "What is an N+1 query problem, and how would you recognise and fix it?",
                    "Explain how you would add caching to a full-stack app, and what goes stale when you do.",
                    "How would you handle a form that must work offline and sync when the connection returns?",
                    "What trade-offs do you consider when choosing between a single server and separate frontend and backend deployments?",
                    "How would you find and fix a slow page that loads a lot of data from the backend?",
                    "A full-stack app feels slow when many users log in at once. What would you check first on each layer?",
                    "What is the most interesting full-stack pattern or tool you have learned recently, and where would you use it?",
                ],
            ),
        ],
        "hard": [
            (
                "Advanced full-stack internals: auth flows, database transactions, and API design under load.",
                [
                    "Introduce yourself and describe the hardest technical problem you have solved across the stack.",
                    "Explain the full OAuth2 authorization code flow. Where does each token live, and what can go wrong at each step?",
                    "How do database transactions work, and what is the difference between read-committed and serializable isolation?",
                    "What is a race condition between two API requests, and how would you prevent double-booking the same slot?",
                    "Explain how refresh-token rotation works and why it is safer than a long-lived access token.",
                    "How would you design a versioned public API so old clients keep working after you change a response?",
                    "What is the difference between optimistic and pessimistic locking in a database, and when would you use each?",
                    "Explain how WebSockets differ from HTTP polling for real-time features, and what each costs on the server.",
                    "Design a rate limiter that works across multiple backend servers. Where does the shared state live?",
                    "What is a problem in full-stack development you still find genuinely hard, and how are you working on it?",
                ],
            ),
            (
                "Production full-stack: reliability, scaling, and debugging distributed systems.",
                [
                    "Tell me about a full-stack system you built or studied that had to handle many users. How was it structured?",
                    "How would you diagnose a slow API endpoint in production - what would you measure on each layer?",
                    "Explain how you would implement a background job queue, and how you would make sure no job is lost or run twice.",
                    "What is a circuit breaker, and where would you use one between your backend and a third-party service?",
                    "How do you handle database migrations in production without downtime?",
                    "Describe how you would add request tracing across frontend, backend, and database calls. What would you look for?",
                    "Your app's error rate spiked after a deploy. Walk me through your rollback and investigation plan.",
                    "How would you design an idempotent payment endpoint so a retried request never charges twice?",
                    "What strategies would you use to keep a full-stack app fast under a sudden traffic spike?",
                    "Describe a production incident you have read about or experienced. What was the root cause, and what would you change?",
                ],
            ),
            (
                "Full-stack architecture: designing scalable systems, data flow, and engineering trade-offs.",
                [
                    "How do you approach learning a large, unfamiliar full-stack codebase before changing it?",
                    "Design a URL shortener end to end: frontend, API, storage, and how you would handle millions of links.",
                    "Compare a monolith with microservices for a startup's first product. What pushes you toward one or the other?",
                    "How would you handle a feature that needs strong consistency across two services without a shared database?",
                    "Explain eventual consistency. Where would you accept it in a system, and where would you refuse?",
                    "How would you design caching across the stack - browser, CDN, backend, and database - and how do you invalidate it?",
                    "What is the difference between horizontal and vertical scaling, and what limits each for your database versus your backend?",
                    "Design a notification system that delivers millions of messages. How do you guarantee delivery without duplicates?",
                    "A service must stay up during a database migration that renames a column. How would you plan the rollout?",
                    "If you were the tech lead for a new product, what would you decide first - framework, data model, or deployment - and why?",
                ],
            ),
        ],
    },
    "datascience": {
        "easy": [
            (
                "Data science fundamentals: data types, statistics basics, and the data workflow.",
                [
                    "Tell me about yourself and what first got you interested in data science.",
                    "What is data science, and how is it different from just writing programs?",
                    "Explain the difference between structured and unstructured data, with examples of each.",
                    "What are mean, median, and mode, and when is the median more useful than the mean?",
                    "What is a dataset, and what are rows and columns in it?",
                    "How would you explain a bar chart versus a line chart, and when would you use each?",
                    "What is Python's role in data science, and which libraries have you used?",
                    "What is the difference between supervised and unsupervised learning, in simple terms?",
                    "Imagine explaining data cleaning to someone new. Why does it matter before any analysis?",
                    "What is one data science topic you found confusing at first, and how did you get comfortable with it?",
                ],
            ),
            (
                "Working with data: pandas, cleaning, simple charts, and answering questions from data.",
                [
                    "Walk me through a small data project you did recently - what data did you use, and what did you find?",
                    "How would you use pandas to load a CSV file and show the first five rows?",
                    "What is a missing value in a dataset, and what are two ways to handle it?",
                    "How would you find the average marks of students in a class using Python?",
                    "Explain what a histogram shows, and when you would use one instead of a bar chart.",
                    "How do you filter rows in a pandas DataFrame - for example, students who scored above 80?",
                    "What is the difference between a DataFrame and a Series in pandas?",
                    "How would you check whether a dataset has duplicate rows, and what would you do about them?",
                    "Your chart looks wrong even though the code ran. How would you find the mistake in your data or code?",
                    "Describe a bug or wrong result you found in a data analysis. How did you catch it?",
                ],
            ),
            (
                "Thinking with data: asking good questions, comparing approaches, and reasoning about results.",
                [
                    "If you had to teach data science to a friend in one week, which topics would you cover first and why?",
                    "Why do you think data science is in demand across almost every industry today?",
                    "When would you use a chart, and when would a simple table of numbers be better?",
                    "What happens step by step in a data science project, from getting data to sharing results?",
                    "Explain the difference between correlation and causation with a real-life example.",
                    "How would you decide whether a dataset is good enough to answer your question?",
                    "What is the difference between an average and a distribution, and why does it matter?",
                    "How would you explain the idea of a prediction from data to someone who has never heard of machine learning?",
                    "A classmate's analysis says something surprising. How would you check whether the result is trustworthy?",
                    "If you could change one thing about how data is taught to beginners, what would it be and why?",
                ],
            ),
        ],
        "medium": [
            (
                "Core data science at interview depth: statistics, pandas, and the machine learning workflow.",
                [
                    "Introduce yourself and describe the most substantial data project you have worked on.",
                    "Explain the difference between classification and regression, with one example of each.",
                    "What is overfitting in machine learning, and how do you detect and reduce it?",
                    "How does train-test split work, and why must you never test on your training data?",
                    "Explain the difference between a histogram and a box plot, and what each reveals about a distribution.",
                    "What is feature scaling, and why do some algorithms need it while others do not?",
                    "How does a decision tree decide where to split the data?",
                    "What are precision and recall, and when would you care more about one than the other?",
                    "Suppose you are predicting house prices from a dataset. Walk me through your steps from raw data to a first model.",
                    "Tell me about a data science concept you misunderstood for a long time. What made it click?",
                ],
            ),
            (
                "Doing data science: cleaning data, building models, evaluating results, and communicating them.",
                [
                    "Walk me through a data project where the raw data was messy. How did you clean it, and what did you learn?",
                    "How would you handle missing values in a dataset - when do you fill them, and when do you drop the rows?",
                    "What is a confusion matrix, and how do you read it for a binary classifier?",
                    "How would you use scikit-learn to train a model and check its accuracy?",
                    "Explain the difference between a bar chart, a scatter plot, and a heatmap. When would you use each?",
                    "How do you detect and handle outliers in a dataset, and when should you keep them?",
                    "What is cross-validation, and why is it better than a single train-test split?",
                    "How would you explain your model's results to a non-technical manager who needs to make a decision?",
                    "Your model's accuracy is 95% but it is useless in practice. What could be wrong?",
                    "Describe a time you improved a model's results. What did you change and what improved?",
                ],
            ),
            (
                "Data science design thinking: feature engineering, model selection, and trade-offs.",
                [
                    "If you joined a team maintaining a data science project, how would you get up to speed in your first two weeks?",
                    "Compare a decision tree with a random forest. When would you pick each, and what does each cost?",
                    "What is feature engineering, and can you give an example where a new feature made a big difference?",
                    "How would you choose between a simple model and a complex one for a business problem?",
                    "Explain the bias-variance tradeoff in your own words, and how it guides model choice.",
                    "How would you design an experiment to test whether a new website feature actually improves sales?",
                    "What trade-offs do you consider when your model must be both accurate and explainable?",
                    "How would you find and fix data leakage in a machine learning pipeline?",
                    "A model works well offline but poorly in production. What would you investigate first?",
                    "What is the most interesting data science technique or library you have learned recently, and where would you use it?",
                ],
            ),
        ],
        "hard": [
            (
                "Advanced data science: model internals, regularisation, and statistical reasoning.",
                [
                    "Introduce yourself and describe the hardest data problem you have solved.",
                    "Explain how gradient descent works, and what happens when the learning rate is too high or too low.",
                    "How does a random forest reduce variance compared to a single decision tree?",
                    "What is regularisation (L1 versus L2), and how does it change what a model learns?",
                    "Explain the difference between bagging and boosting, and when you would choose each.",
                    "How does k-fold cross-validation work, and what does it tell you that a single split cannot?",
                    "What is the curse of dimensionality, and how do you deal with it in practice?",
                    "Explain how a neural network learns - forward pass, loss, and backpropagation - at a high level.",
                    "Design a churn-prediction model for a subscription business. Which features would you build, and how would you evaluate it?",
                    "What is a problem in data science you still find genuinely hard, and how are you working on it?",
                ],
            ),
            (
                "Production data science: pipelines, drift, and deploying models that keep working.",
                [
                    "Tell me about a data system you built or studied that served predictions to real users. How was it structured?",
                    "How would you design a data pipeline that ingests, cleans, and stores new data every day without manual work?",
                    "What is data drift, and how would you detect that a deployed model is going stale?",
                    "How would you version datasets and models so an experiment from six months ago can be reproduced?",
                    "Explain how you would A/B test a new recommendation model in production without harming users.",
                    "How do you handle class imbalance - for example, fraud that is 1 in 10,000 transactions?",
                    "Your deployed model's accuracy dropped suddenly last week. Walk me through your investigation.",
                    "How would you design a feature store, and what problems does it solve for a team?",
                    "What strategies would you use to make a large training job faster without buying more hardware?",
                    "Describe a real-world ML failure you have read about. What went wrong, and what would you change?",
                ],
            ),
            (
                "Data science architecture: designing end-to-end ML systems and engineering trade-offs.",
                [
                    "How do you approach learning a large, unfamiliar data codebase before changing it?",
                    "Design a recommendation system for an online store. Walk through data, features, model, and how you would measure success.",
                    "Compare batch predictions with real-time predictions. What pushes you toward one or the other?",
                    "How would you handle a model that must explain its decisions to users, such as a loan approval model?",
                    "Explain the trade-offs between a simple interpretable model and a complex black-box model in a regulated industry.",
                    "How would you design a fraud-detection system that must respond in under 100 milliseconds?",
                    "What is the difference between offline evaluation and online evaluation, and why do they disagree?",
                    "Design a system that retrains a model automatically. When should it retrain, and when should a human approve?",
                    "A dataset contains sensitive personal data. How would you build a model while protecting privacy?",
                    "If you were the tech lead for a new data product, what would you decide first - data, model, or deployment - and why?",
                ],
            ),
        ],
    },
    "aiml": {
        "easy": [
            (
                "AI/ML fundamentals: what machine learning is, types of learning, and basic terms.",
                [
                    "Tell me about yourself and what first got you interested in AI and machine learning.",
                    "What is artificial intelligence, and how is machine learning different from it?",
                    "Explain supervised learning in simple terms, with a real-life example.",
                    "What is the difference between a model and an algorithm in machine learning?",
                    "What is training data, and why does a model need a lot of it?",
                    "How would you explain prediction to someone who has never heard of machine learning?",
                    "What is the difference between classification and regression, in simple terms?",
                    "What is a neural network, at a very high level, and what is it inspired by?",
                    "Imagine explaining machine learning to a friend using a real-life example like learning to recognise animals. How would you explain it?",
                    "What is one AI topic you found confusing at first, and how did you get comfortable with it?",
                ],
            ),
            (
                "Trying ML: small models, datasets, and seeing a model learn.",
                [
                    "Walk me through a small ML project you tried recently - what did you build, and what happened?",
                    "How would you train a model that predicts whether an email is spam or not?",
                    "What is a dataset, and what would a good dataset for recognising handwritten digits look like?",
                    "How would you split data into training and testing sets, and why does it matter?",
                    "What is accuracy, and why can a high accuracy still be misleading?",
                    "How would you use scikit-learn to train your first classifier in a few lines of code?",
                    "What happens when a model sees data it was never trained on?",
                    "What is overfitting, in simple terms, and how would you explain it with an example?",
                    "Your model's predictions are wrong half the time. How would you start figuring out why?",
                    "Describe a mistake you made while training a model. What did you learn from it?",
                ],
            ),
            (
                "Thinking about AI: what models can and cannot do, and comparing approaches.",
                [
                    "If you had to teach machine learning to a friend in one week, which topics would you cover first and why?",
                    "Why do you think AI has become so important in the last few years?",
                    "When would you use a rule-based program, and when would you use machine learning, to solve the same problem?",
                    "What happens step by step when you train a simple machine learning model?",
                    "Explain the difference between a model that memorises its training data and one that generalises.",
                    "How would you decide whether a problem is even a good fit for machine learning?",
                    "What is the difference between AI that makes a prediction and AI that makes a decision?",
                    "How would you explain the idea of learning from examples to a beginner?",
                    "A classmate claims their model is 99% accurate. What questions would you ask before believing them?",
                    "If you could change one thing about how AI is taught to beginners, what would it be and why?",
                ],
            ),
        ],
        "medium": [
            (
                "Core ML at interview depth: the ML workflow, evaluation, and classic algorithms.",
                [
                    "Introduce yourself and describe the most substantial ML project you have worked on.",
                    "Explain the difference between supervised, unsupervised, and reinforcement learning, with one example of each.",
                    "What is overfitting, and which techniques do you use to prevent it?",
                    "How does a decision tree work, and what are its main strengths and weaknesses?",
                    "Explain precision, recall, and F1 score. When would you optimise for recall over precision?",
                    "What is a confusion matrix, and how do you read it?",
                    "How does k-nearest neighbours work, and when does it perform badly?",
                    "What is feature scaling, and why do algorithms like k-NN and SVM need it?",
                    "Suppose you are building a model to predict student dropouts. Walk me through your steps from data to deployment.",
                    "Tell me about an ML concept you misunderstood for a long time. What made it click?",
                ],
            ),
            (
                "Building ML: training models, tuning, evaluating, and explaining results.",
                [
                    "Walk me through an ML project where your first model performed badly. What did you change?",
                    "How would you handle missing values and categorical features before training a model?",
                    "What is cross-validation, and how do you use it to compare two models fairly?",
                    "How would you use scikit-learn to build a pipeline that scales features and trains a classifier?",
                    "Explain the difference between a random forest and gradient boosting. When would you pick each?",
                    "How do you detect data leakage, and why is it so dangerous?",
                    "What is a ROC curve and AUC, and when are they more useful than accuracy?",
                    "How would you explain a model's predictions to a non-technical stakeholder?",
                    "Your model works on your laptop but fails on new data in production. What could be wrong?",
                    "Describe a time you improved a model's performance. What did you change and what improved?",
                ],
            ),
            (
                "ML design thinking: model selection, trade-offs, and the full lifecycle.",
                [
                    "If you joined a team maintaining an ML project, how would you get up to speed in your first two weeks?",
                    "Compare logistic regression with a neural network for a tabular classification problem. Which would you pick and why?",
                    "What is the bias-variance tradeoff, and how does it guide your choice of model complexity?",
                    "How would you design an experiment to test whether a new recommendation algorithm is better than the old one?",
                    "Explain the difference between offline metrics and business metrics, and why they can disagree.",
                    "How would you decide how much data you need before training a model?",
                    "What trade-offs do you consider when a model must be both accurate and fast enough to run in real time?",
                    "How would you find and fix a model that performs well for one group of users but badly for another?",
                    "A model works well offline but poorly in production. What would you investigate first?",
                    "What is the most interesting ML technique or paper you have learned about recently, and where would you use it?",
                ],
            ),
        ],
        "hard": [
            (
                "Advanced ML internals: gradient descent, regularisation, and how models actually learn.",
                [
                    "Introduce yourself and describe the hardest ML problem you have solved.",
                    "Explain gradient descent in depth, including momentum and adaptive learning rates.",
                    "How does backpropagation compute gradients in a neural network?",
                    "What is the difference between L1 and L2 regularisation, and how does each affect the learned weights?",
                    "Explain how a transformer uses self-attention, at a high level, and why it replaced RNNs for language.",
                    "What is the vanishing gradient problem, and which architectures or tricks address it?",
                    "How does a convolutional neural network detect features in an image, layer by layer?",
                    "Explain the difference between bagging and boosting, and why boosting can overfit if pushed too far.",
                    "Design a model that detects fraudulent transactions in real time. Which features and model would you use, and why?",
                    "What is a problem in ML you still find genuinely hard, and how are you working on it?",
                ],
            ),
            (
                "Production ML: deployment, monitoring, drift, and keeping models reliable.",
                [
                    "Tell me about an ML system you built or studied that served predictions to real users. How was it structured?",
                    "How would you deploy a model as an API, and what would you monitor once it is live?",
                    "What is training-serving skew, and how would you prevent it?",
                    "How would you detect and respond to data drift in a deployed model?",
                    "Explain how you would A/B test a new model in production without harming users.",
                    "How do you version models and datasets so an old experiment can be reproduced exactly?",
                    "Your deployed model's performance dropped suddenly. Walk me through your investigation.",
                    "How would you design a feature store, and what problems does it solve?",
                    "What strategies would you use to make model inference faster in production?",
                    "Describe a real-world ML failure you have read about. What went wrong, and what would you change?",
                ],
            ),
            (
                "ML architecture: designing end-to-end AI systems and engineering trade-offs.",
                [
                    "How do you approach learning a large, unfamiliar ML codebase before changing it?",
                    "Design a recommendation system for a video platform. Walk through data, features, model, and how you would measure success.",
                    "Compare batch inference with real-time inference. What pushes you toward one or the other?",
                    "How would you build an AI system that must explain its decisions, such as a loan approval model?",
                    "Explain the trade-offs between a large pre-trained model and a small model trained from scratch.",
                    "How would you design a chatbot that answers questions from a company's documents? Walk through retrieval and generation.",
                    "What is the difference between fine-tuning and prompt engineering for a large language model, and when would you use each?",
                    "Design a system that retrains a model automatically. When should it retrain, and when should a human approve?",
                    "A dataset contains sensitive personal data. How would you build a model while protecting privacy?",
                    "If you were the tech lead for a new AI product, what would you decide first - data, model, or deployment - and why?",
                ],
            ),
        ],
    },
    "sql": {
        "easy": [
            (
                "SQL fundamentals: tables, SELECT, filtering, and sorting.",
                [
                    "Tell me about yourself and what first got you interested in working with data and SQL.",
                    "What is SQL, and what is a relational database?",
                    "Explain the difference between a table, a row, and a column, with a small example.",
                    "How would you write a query to select all columns from a table called students?",
                    "What does the WHERE clause do, and how would you use it to find students older than 18?",
                    "How do ORDER BY and LIMIT work together to find the top 5 scorers?",
                    "What is the difference between SELECT * and selecting specific columns? Why does it matter?",
                    'How would you find all students whose name starts with the letter "A"?',
                    "Imagine explaining a database to someone who only knows spreadsheets. How would you explain it?",
                    "What is one SQL topic you found confusing at first, and how did you get comfortable with it?",
                ],
            ),
            (
                "Writing SQL: filtering, aggregations, and changing data safely.",
                [
                    "Walk me through a small SQL task you did recently - what data did you query, and what did you find?",
                    "How would you count how many students are in each class using GROUP BY?",
                    "What is the difference between WHERE and HAVING, and when would you use each?",
                    "How would you insert a new student record into a table?",
                    "Explain what DISTINCT does, and when you would use it.",
                    "How would you update the marks of one specific student without changing anyone else's?",
                    "What are aggregate functions like COUNT, SUM, and AVG, and how do you use them?",
                    "How would you delete a single row safely, and what mistake do people often make with DELETE?",
                    "Your query returns no rows even though the data exists. How would you find the mistake?",
                    "Describe a wrong result you got from a SQL query. How did you catch and fix it?",
                ],
            ),
            (
                "Thinking in SQL: designing queries, comparing approaches, and reasoning about data.",
                [
                    "If you had to teach SQL to a friend in one week, which topics would you cover first and why?",
                    "Why do you think SQL is still essential even with modern NoSQL databases and AI tools?",
                    "When would you use a filter in WHERE, and when would you use a CASE expression instead?",
                    "What happens step by step when you run a SELECT query?",
                    "Explain the difference between a query that returns one row per student and one that returns one row per class.",
                    "How would you decide whether to store data in one table or split it into two?",
                    "What is the difference between a primary key and a unique constraint, in simple terms?",
                    "How would you explain the idea of asking the database a question to a beginner?",
                    "A classmate's query returns duplicate rows. How would you help them find the cause?",
                    "If you could change one thing about SQL to make it easier for beginners, what would it be and why?",
                ],
            ),
        ],
        "medium": [
            (
                "Core SQL at interview depth: joins, subqueries, grouping, and NULL handling.",
                [
                    "Introduce yourself and describe the most substantial SQL work you have done.",
                    "Explain the difference between INNER JOIN, LEFT JOIN, RIGHT JOIN, and FULL JOIN, with one example of each.",
                    "How do you handle NULL values in SQL, and why does = NULL never match anything?",
                    "What is a subquery, and when would you use one instead of a join?",
                    "Explain the difference between UNION and UNION ALL, and when the difference matters.",
                    "How would you find the second-highest salary in an employees table?",
                    "What is the difference between a primary key and a foreign key, and how do they enforce relationships?",
                    "How does GROUP BY work with aggregate functions, and what happens if you select a column that is not grouped?",
                    "Suppose you have tables for customers and orders. How would you find customers who have never placed an order?",
                    "Tell me about a SQL concept you misunderstood for a long time. What made it click?",
                ],
            ),
            (
                "Writing SQL at work: reporting queries, window functions, and data changes.",
                [
                    "Walk me through a reporting query you wrote. What was the question, and how did you answer it with SQL?",
                    "How would you use a window function like ROW_NUMBER() to rank students within each class?",
                    "What is a CTE (WITH clause), and why is it better than a deeply nested subquery?",
                    "How would you calculate a running total of sales by month using SQL?",
                    "Explain the difference between DELETE and TRUNCATE, and when you would use each.",
                    "How do you update many rows at once based on values in another table?",
                    "What is an index, and how does it make a query faster - and when does it slow things down?",
                    "How would you find duplicate rows in a table and remove all but one copy?",
                    "Your query is correct but very slow on a large table. How would you start improving it?",
                    "Describe a time you rewrote a query to make it faster or clearer. What did you change?",
                ],
            ),
            (
                "SQL design thinking: schema design, normalisation, and query trade-offs.",
                [
                    "If you joined a team with a large existing database, how would you get up to speed in your first two weeks?",
                    "Compare a normalised schema with a denormalised one. When would you deliberately denormalise?",
                    "How would you design tables for an online store with customers, products, orders, and order items?",
                    "What is the difference between a one-to-many and a many-to-many relationship, and how do you model each?",
                    "Explain what a transaction is in SQL, and what ACID means in practice.",
                    "How would you design a query that must be both correct and fast on millions of rows?",
                    "What trade-offs do you consider when adding an index to a table that is written to very often?",
                    "How would you find and fix a slow query in production without breaking the application?",
                    "A table has grown to hundreds of millions of rows. What are your options for keeping queries fast?",
                    "What is the most interesting SQL feature or technique you have learned recently, and where would you use it?",
                ],
            ),
        ],
        "hard": [
            (
                "Advanced SQL: window functions, recursive queries, and execution plans.",
                [
                    "Introduce yourself and describe the hardest SQL problem you have solved.",
                    "Explain how the database executes a query - parsing, planning, and what EXPLAIN shows you.",
                    "How do window functions like RANK(), DENSE_RANK(), and LAG() differ, and when would you use each?",
                    "What is a recursive CTE, and how would you use one to walk an employee-manager hierarchy?",
                    "Explain the difference between a clustered and a non-clustered index, and how each affects reads and writes.",
                    "How does a database handle two transactions that try to update the same row at the same time?",
                    "What is a deadlock in a database, and how would you diagnose and prevent one?",
                    "How would you write a query that pivots rows into columns, for example monthly sales as columns?",
                    "Design a query that finds the top 3 products by revenue in each category, in a single statement.",
                    "What is a problem in SQL you still find genuinely hard, and how are you working on it?",
                ],
            ),
            (
                "Production SQL: performance tuning, locking, and keeping large databases healthy.",
                [
                    "Tell me about a database you worked with or studied that served a real application. How was it structured?",
                    "How would you diagnose a query that suddenly became slow after running fine for months?",
                    "Explain how you would design indexes for a table that is queried by user_id and by created_at in different queries.",
                    "What is a covering index, and when does it turn a slow query into a fast one?",
                    "How do you handle a migration that adds a NOT NULL column to a table with millions of rows without downtime?",
                    "Describe how you would set up read replicas, and what can go wrong when reads lag behind writes?",
                    "Your database CPU is at 100% during peak hours. Walk me through your investigation.",
                    "How would you design a sharding strategy for a table that has outgrown a single database?",
                    "What strategies would you use to archive old data without breaking queries that still need it?",
                    "Describe a real database incident you have read about. What went wrong, and what would you change?",
                ],
            ),
            (
                "SQL architecture: designing data systems, consistency, and engineering trade-offs.",
                [
                    "How do you approach learning a large, unfamiliar database schema before changing it?",
                    "Design the database for a ride-sharing app: riders, drivers, trips, and payments. Walk through your tables and keys.",
                    "Compare a single relational database with a polyglot setup (SQL plus a cache plus a search engine). What pushes you toward each?",
                    "How would you handle a feature that needs strong consistency across two services without a shared database?",
                    "Explain the trade-offs between normalising for correctness and denormalising for read speed.",
                    "How would you design an audit log that records every change to a sensitive table without slowing down writes?",
                    "What is the difference between OLTP and OLAP workloads, and how does that change how you design the schema?",
                    "Design a system that keeps a search index in sync with a relational database. What breaks when they drift apart?",
                    "A database must stay up during a migration that renames a column. How would you plan the rollout?",
                    "If you were the tech lead for a new data-heavy product, what would you decide first - schema, database engine, or deployment - and why?",
                ],
            ),
        ],
    },
    "general": {
        "easy": [
            (
                "General interview fundamentals: introducing yourself, teamwork, and basic problem-solving.",
                [
                    "Tell me about yourself and what got you interested in technology.",
                    "What are your greatest strengths, and can you give an example of each in action?",
                    "Why do you want to work in technology, and what excites you most about it?",
                    "Describe a project you worked on that you are proud of. What was your role?",
                    "How do you approach learning a new programming language or tool?",
                    "What is the difference between working alone and working in a team, in your experience?",
                    "Tell me about a time you worked in a team. What did you contribute?",
                    "How do you handle a deadline when you realise you might not finish in time?",
                    "Imagine explaining a technical idea to someone with no technical background. How would you do it?",
                    "What is one skill you are currently trying to improve, and how are you practising it?",
                ],
            ),
            (
                "Applied general skills: real situations, challenges, and how you work.",
                [
                    "Walk me through a challenge you faced in a college project. How did you overcome it?",
                    "Describe a time you had to debug a problem for a long time. What kept you going?",
                    "How do you prioritise when you have three assignments due in the same week?",
                    "Tell me about a time you received critical feedback. How did you respond?",
                    "What do you do when you get stuck on a problem and no one is around to help?",
                    "How would you explain your final-year project to an interviewer in two minutes?",
                    "Describe a situation where you had to learn something completely new under pressure.",
                    "How do you stay organised when juggling classes, projects, and other commitments?",
                    "Your teammate is not contributing to a group project. How would you handle it?",
                    "Describe a mistake you made in a project. What did you learn from it?",
                ],
            ),
            (
                "Thinking about work: motivation, goals, and how you solve problems.",
                [
                    "If you had to teach a friend your favourite subject in one week, how would you plan it?",
                    "Why do you think communication matters as much as technical skill for a developer?",
                    "When do you ask for help, and when do you keep trying on your own?",
                    "What does a good workday look like for you, and what makes it good?",
                    "Explain the difference between being busy and being productive, with an example.",
                    "How would you decide between two solutions when both seem to work?",
                    "What is the difference between a short-term goal and a long-term goal in your career?",
                    "How do you handle a situation where you disagree with a teammate's approach?",
                    "A project you are on changes direction halfway through. How would you adapt?",
                    "If you could design your ideal first job, what would it look like and why?",
                ],
            ),
        ],
        "medium": [
            (
                "General interview depth: experience, strengths, and structured problem-solving.",
                [
                    "Introduce yourself and walk me through the project you are most proud of, step by step.",
                    "What is your biggest technical strength, and what evidence do you have for it?",
                    "Describe a complex problem you solved. How did you break it down?",
                    "How do you evaluate whether a solution is good enough, or whether it needs more work?",
                    "Tell me about a time you improved a process or a piece of code that others were using.",
                    "What is the difference between writing code that works and writing code that is maintainable?",
                    "How do you keep your technical skills current, and what are you learning right now?",
                    "Describe a disagreement you had with a teammate about a technical decision. How was it resolved?",
                    "How do you handle feedback on your code during a review?",
                    "Tell me about a technical concept you misunderstood for a long time. What made it click?",
                ],
            ),
            (
                "Applied professional skills: teamwork, delivery, and handling real situations.",
                [
                    "Walk me through a project where you had to deliver under a tight deadline. What did you prioritise?",
                    "Describe a time you took ownership of a problem nobody else wanted to touch.",
                    "How do you estimate how long a task will take, and what do you do when your estimate is wrong?",
                    "Tell me about a time you had to explain a technical problem to a non-technical person.",
                    "How do you test your own work before calling it done?",
                    "Describe a situation where you found a bug in someone else's code. How did you raise it?",
                    "What do you do when requirements change in the middle of a task you have almost finished?",
                    "How would you onboard a new teammate to a project you know well?",
                    "Describe a time you automated something repetitive. What did you build, and what did it save?",
                    "Tell me about a project that failed or went badly. What would you do differently now?",
                ],
            ),
            (
                "Professional judgement: trade-offs, priorities, and growth.",
                [
                    "If you joined a team as the newest member, how would you earn trust in your first month?",
                    "Compare depth and breadth in technical skills. Which matters more early in a career, and why?",
                    "How would you decide whether to build a feature yourself or use an existing library?",
                    "What is the difference between a quick fix and a proper fix, and when is each acceptable?",
                    "How do you handle a task where the requirements are unclear?",
                    "Describe how you would plan a two-week project with three other people.",
                    "What trade-offs do you consider when choosing between shipping fast and shipping well?",
                    "How would you find and fix the root cause of a recurring bug instead of patching it each time?",
                    "A system you depend on goes down during a demo. How would you handle it?",
                    "What is the most valuable lesson you have learned from a project so far?",
                ],
            ),
        ],
        "hard": [
            (
                "Advanced professional reasoning: systems thinking, leadership, and hard trade-offs.",
                [
                    "Introduce yourself and describe the hardest problem you have solved, technical or otherwise.",
                    "How do you approach a problem you have never seen before, with no obvious starting point?",
                    "Explain how you would design a system you have never built, from requirements to a first version.",
                    "What is the difference between a good engineer and a great one, in your view?",
                    "How do you make a technical decision when the data is incomplete and the deadline is fixed?",
                    "Describe a time you had to convince others to change a technical approach. How did you do it?",
                    "How do you balance writing new features against paying down technical debt?",
                    "What would you do if you discovered a serious security flaw in a system the day before launch?",
                    "How do you evaluate a new technology before deciding to use it in a real project?",
                    "What is a problem in software you still find genuinely hard, and how are you working on it?",
                ],
            ),
            (
                "Production judgement: incidents, reliability, and learning from failure.",
                [
                    "Tell me about a system you built or studied that had to work reliably for real users. How was it structured?",
                    "How would you respond to a production outage in the middle of the night?",
                    "Explain how you would run a blameless postmortem after a serious incident.",
                    "What is the difference between a system that is fast and one that is reliable, and which would you prioritise?",
                    "How do you decide what to monitor and alert on for a service you own?",
                    "Describe how you would roll out a risky change to a system with no downtime.",
                    "Your team's service is degrading slowly over weeks. How would you investigate?",
                    "How would you design a handover so a service you built keeps running well after you leave the team?",
                    "What strategies would you use to keep a system fast when its usage suddenly grows tenfold?",
                    "Describe a real incident you have read about. What went wrong, and what would you change?",
                ],
            ),
            (
                "Engineering leadership: architecture, teams, and long-term decisions.",
                [
                    "How do you approach joining a large, unfamiliar codebase and team?",
                    "Design a product from scratch. What would you build first, and what would you deliberately leave for later?",
                    "Compare building in-house with buying or using an existing service. What pushes you toward each?",
                    "How would you handle a project where two teams disagree on who owns a shared component?",
                    "Explain the trade-offs between moving fast and building for the long term.",
                    "How would you design a system that must be both secure and easy for users?",
                    "What is the difference between scaling a system and scaling a team, and which is harder?",
                    "Design a process for reviewing code so quality stays high without slowing the team down.",
                    "A critical system depends on one person who is leaving. How would you reduce that risk?",
                    "If you were the tech lead for a new product, what would you decide first, and why?",
                ],
            ),
        ],
    },
}


# ------------------------------------------------------------------
# Domain normalisation for question sets.
# ------------------------------------------------------------------

_DOMAIN_ALIASES = {
    "java": "java",
    "python": "python",
    "py": "python",
    "javascript": "javascript",
    "js": "javascript",
    "ecmascript": "javascript",
    "react": "react",
    "reactjs": "react",
    "react.js": "react",
    "full stack": "fullstack",
    "full stack development": "fullstack",
    "full-stack": "fullstack",
    "full-stack development": "fullstack",
    "fullstack": "fullstack",
    "web development": "fullstack",
    "web dev": "fullstack",
    "webdev": "fullstack",
    "web": "fullstack",
    "data science": "datascience",
    "data-science": "datascience",
    "data_science": "datascience",
    "datascience": "datascience",
    "ds": "datascience",
    "ai": "aiml",
    "ai/ml": "aiml",
    "ai / machine learning": "aiml",
    "ai/machine learning": "aiml",
    "ai & ml": "aiml",
    "machine learning": "aiml",
    "ml": "aiml",
    "deep learning": "aiml",
    "artificial intelligence": "aiml",
    "sql": "sql",
    "mysql": "sql",
    "postgresql": "sql",
    "postgres": "sql",
    "database": "sql",
    "databases": "sql",
    "general": "general",
}


def normalize_question_domain(domain) -> str:
    """
    Map a free-form domain string (as sent by the frontend setup
    page) to a question-set key. Unlike normalize_domain() in
    analysis/skill_taxonomy.py, this keeps all 8 setup domains
    distinct. Unknown domains fall back to "general".
    """
    if not domain:
        return "general"

    key = str(domain).strip().lower()

    if key in QUESTION_SETS:
        return key

    if key in _DOMAIN_ALIASES:
        return _DOMAIN_ALIASES[key]

    return "general"


def _normalize_difficulty(difficulty) -> str:
    """Normalise to one of Easy / Medium / Hard (default Medium)."""
    level = str(difficulty or "Medium").strip().title()
    if level not in ("Easy", "Medium", "Hard"):
        return "Medium"
    return level


def get_question_set(domain, difficulty, set_index=0):
    """
    Return (questions, focus) for one curated set.

    `set_index` wraps modulo NUM_SETS, so any integer is safe.
    Returns a copy of the question list so callers cannot mutate
    the module-level data. Unknown domains fall back to the
    "general" sets; unknown difficulties fall back to "Medium".
    """
    domain_key = normalize_question_domain(domain)
    level = _normalize_difficulty(difficulty)
    index = int(set_index or 0) % NUM_SETS

    focus, questions = QUESTION_SETS[domain_key][level.lower()][index]

    return list(questions), focus


def list_domains():
    """Domain keys that have their own curated sets."""
    return sorted(QUESTION_SETS.keys())
