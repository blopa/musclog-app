Pod::Spec.new do |s|
  s.name           = 'ModalOrphan'
  s.version        = '0.1.0'
  s.summary        = 'Finds and dismisses a React Native modal controller left on screen after its content went away.'
  s.description    = 'Local Expo module that reads the presented UIViewController chain.'
  s.author         = ''
  s.homepage       = 'https://docs.expo.dev/modules/'
  s.platforms      = { :ios => '15.1' }
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'

  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
  }

  s.source_files = "**/*.{h,m,mm,swift}"
end
