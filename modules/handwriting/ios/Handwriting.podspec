Pod::Spec.new do |s|
  s.name = 'Handwriting'
  s.version = '1.0.0'
  s.summary = 'On-device PencilKit recognition for Notes'
  s.author = 'hello-iphone'
  s.homepage = 'https://developer.apple.com/documentation/pencilkit'
  s.license = { :type => 'MIT' }
  s.source = { :path => '.' }
  s.platforms = { :ios => '16.4' }
  s.swift_version = '5.9'
  s.static_framework = true
  s.source_files = '**/*.swift'
  s.frameworks = 'PencilKit'
  s.dependency 'ExpoModulesCore'
end
