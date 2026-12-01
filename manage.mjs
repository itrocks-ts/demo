import { execFileSync, spawn } from 'node:child_process'
import { appendFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = dirname(fileURLToPath(import.meta.url))
const manifestPath = join(root, 'package.json')
const lockfilePath = join(root, 'package-lock.json')
const modulesPath = join(root, 'node_modules')
const work = join(root, '.demo-sync')
const skip = 'ITROCKS_DEMO_SKIP_SYNC'

function run(command, args, options) {
	return execFileSync(command, args, { stdio: 'inherit', ...options })
}

function npm(args, cwd = root) {
	run(process.execPath, [process.env.npm_execpath, ...args], npmOptions(cwd))
}

function npmOptions(cwd) {
	return { cwd, env: { ...process.env, [skip]: '1' }, stdio: 'inherit' }
}

function packageName(value) {
	const name = value?.replace(/^@itrocks\//, '')
	if (!name || !/^[a-z0-9][a-z0-9._-]*$/.test(name) || ['demo', 'node_modules'].includes(name)) {
		throw new Error(`Invalid package name: ${value ?? '(missing)'}`)
	}
	return name
}

function demoDirectory(repository) {
	const directory = join(repository, 'demo')
	if (!lstatSync(join(directory, 'index.html'), { throwIfNoEntry: false })?.isFile()) {
		throw new Error(`${repository} must contain demo/index.html`)
	}
	return directory
}

function syncRepository(name) {
	const repository = join(root, name)
	const url = `https://github.com/itrocks-ts/${name}.git`
	if (!lstatSync(repository, { throwIfNoEntry: false })) {
		const temporary = join(work, name)
		run('git', ['clone', '--', url, temporary])
		demoDirectory(temporary)
		renameSync(temporary, repository)
	}
	else {
		const gitValue = args => run('git', ['-C', repository, ...args], { stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8' }).trim()
		const isRepository = lstatSync(repository).isDirectory()
			&& gitValue(['rev-parse', '--show-toplevel']) === realpathSync(repository)
		const isSubmodule = isRepository && gitValue(['rev-parse', '--show-superproject-working-tree']) === root
		if (!isRepository || (!isSubmodule && gitValue(['config', '--get', 'remote.origin.url']) !== url)) {
			throw new Error(`${repository} already exists and is not a clone of ${url}`)
		}
		if (!isSubmodule) run('git', ['-C', repository, 'pull', '--ff-only', 'origin'])
	}
	return repository
}

function readManifest(directory) {
	const path = join(directory, 'package.json')
	return existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : {}
}

function readDemo(name, repository) {
	const directory = demoDirectory(repository)
	return { name, repository, directory, manifest: readManifest(directory), rootManifest: readManifest(repository) }
}

function demoScript(demo, action) {
	const rootScript = `${action}:demo`
	if (demo.rootManifest.scripts?.[rootScript]) return { script: rootScript, cwd: demo.repository }
	if (demo.manifest.scripts?.[action]) return { script: action, cwd: demo.directory }
}

const dependencyGroups = ['dependencies', 'devDependencies', 'optionalDependencies']

async function sharedDependencies(demos) {
	const entries = new Map([['semver', { version: '^7.7.3', group: 'devDependencies', source: '@itrocks/demo' }]])
	for (const { name, manifest } of demos) {
		for (const group of dependencyGroups) {
			for (const [dependency, version] of Object.entries(manifest[group] ?? {})) {
				if (/^(?:file:|link:|workspace:|\.{1,2}[/\\]|[/\\])/.test(version)) {
					throw new Error(`${name} requires ${dependency}@${version}, which must be installable from the catalogue directory`)
				}
				const previous = entries.get(dependency)
				if (!previous) {
					entries.set(dependency, { version, group, source: name })
					continue
				}
				if (version !== previous.version) {
					const { default: semver } = await import('semver')
					const comparable = semver.validRange(version) && semver.validRange(previous.version)
					if (comparable && semver.subset(version, previous.version)) {
						previous.version = version
						previous.source = name
					}
					else if (!comparable || !semver.subset(previous.version, version)) {
						throw new Error(`Align the version requirements for ${dependency}: ${previous.version} (${previous.source}) and ${version} (${name})`)
					}
				}
				if (dependencyGroups.indexOf(group) < dependencyGroups.indexOf(previous.group)) previous.group = group
			}
		}
	}
	const names = [...entries.keys()].sort()
	return Object.fromEntries(dependencyGroups.map(group => [group, Object.fromEntries(names
		.filter(name => entries.get(name).group === group)
		.map(name => [name, entries.get(name).version]))]))
}

function linkSharedDependencies(directory) {
	const link = join(directory, 'node_modules')
	const existing = lstatSync(link, { throwIfNoEntry: false })
	if (!existing) symlinkSync(relative(directory, modulesPath), link, 'junction')
	else if (!existing.isSymbolicLink() || resolve(directory, readlinkSync(link)) !== modulesPath) {
		throw new Error(`Move ${link} aside to use the shared dependencies`)
	}
	const excludes = run('git', ['-C', directory, 'rev-parse', '--path-format=absolute', '--git-path', 'info/exclude'], {
		stdio: ['ignore', 'pipe', 'inherit'], encoding: 'utf8'
	}).trim()
	const localExcludes = existsSync(excludes) ? readFileSync(excludes, 'utf8') : ''
	if (!localExcludes.split(/\r?\n/).includes('/demo/node_modules')) {
		appendFileSync(excludes, '\n/demo/node_modules\n')
	}
}

function buildDemo(demo) {
	const build = demoScript(demo, 'build')
	const start = demoScript(demo, 'start')
	const usesRoot = [build, start].some(command => command?.cwd === demo.repository)
	if (!usesRoot || dependencyGroups.some(group => Object.keys(demo.manifest[group] ?? {}).length)) {
		linkSharedDependencies(demo.directory)
	}
	if (usesRoot) {
		const install = existsSync(join(demo.repository, 'package-lock.json')) ? 'ci' : 'install'
		npm([install, '--include=dev'], demo.repository)
	}
	if (build) npm(['run', build.script], build.cwd)
}

function startDemos() {
	const { demos } = readManifest(root)
	for (const value of demos) {
		const name = packageName(value)
		const command = demoScript(readDemo(name, join(root, name)), 'start')
		if (!command) continue
		const child = spawn(process.execPath, [process.env.npm_execpath, 'run', command.script], npmOptions(command.cwd))
		child.once('error', error => {
			console.error(`${name}: ${error.message}`)
			process.exit(1)
		})
		child.once('exit', (code, signal) => {
			console.error(`${name}: ${command.script} stopped (${signal ?? `exit ${code}`})`)
			process.exit(1)
		})
	}
}

function replaceFile(path, contents) {
	const temporary = join(work, relative(root, path))
	writeFileSync(temporary, contents)
	renameSync(temporary, path)
}

function renderIndex(names) {
	const path = join(root, 'index.html')
	const before = readFileSync(path, 'utf8')
	const links = names.map(name => `\t\t\t<li><a href="#${name}">${name}</a></li>`)
	const after = before.replace(/(<!-- demos:start -->\n)[\s\S]*?(\t+<!-- demos:end -->)/, `$1${links.join('\n')}\n$2`)
	if (after !== before) replaceFile(path, after)
}

async function manage(action, requestedName) {
	if (process.env[skip] === '1' || (action === 'dependencies' && process.env.npm_command !== 'update')) return
	if (action === 'start') return startDemos()
	const addition = action === 'add' ? packageName(requestedName) : null
	try {
		mkdirSync(work)
	}
	catch (error) {
		if (error.code === 'EEXIST') throw new Error(`Synchronization is already in progress (${work})`)
		throw error
	}
	try {
		const before = readFileSync(manifestPath, 'utf8')
		const manifest = JSON.parse(before)
		const names = new Set(manifest.demos.map(packageName))
		if (addition) names.add(addition)
		manifest.demos = [...names].sort()
		const demos = manifest.demos.map(name => readDemo(name, syncRepository(name)))
		for (const [group, dependencies] of Object.entries(await sharedDependencies(demos))) {
			if (Object.keys(dependencies).length) manifest[group] = dependencies
			else delete manifest[group]
		}
		const after = JSON.stringify(manifest, null, '\t') + '\n'
		const changed = after !== before
		const lockfile = changed && existsSync(lockfilePath) ? readFileSync(lockfilePath) : null
		const cleanInstall = action === 'sync' && process.env.npm_command === 'ci'
		let completed = false
		if (changed) replaceFile(manifestPath, after)
		try {
			if (changed || action === 'add') npm(['install'])
			if (action === 'update') npm(['update'])
			for (const demo of demos) buildDemo(demo)
			if (!cleanInstall) renderIndex(manifest.demos)
			completed = true
		}
		finally {
			if (changed && (cleanInstall || !completed)) {
				replaceFile(manifestPath, before)
				if (lockfile) replaceFile(lockfilePath, lockfile)
				else rmSync(lockfilePath, { force: true })
			}
		}
	}
	finally {
		rmSync(work, { force: true, recursive: true })
	}
}

try {
	await manage(process.argv[2], process.argv[3])
}
catch (error) {
	console.error(error.message)
	process.exitCode = 1
}
