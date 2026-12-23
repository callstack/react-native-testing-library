"use strict";(self.rspackChunkwebsite=self.rspackChunkwebsite||[]).push([["st"],{aX(e,t,s){s.N(t);var r=s.r("X1"),i=s.r("l4");function n(e){let t={a:"a",code:"code",h1:"h1",h2:"h2",li:"li",p:"p",ul:"ul",...i.R(),...e.components};return(0,r.jsxs)(r.Fragment,{children:[(0,r.jsxs)(t.h1,{id:"faq",children:[(0,r.jsx)(t.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#faq",children:"#"}),"FAQ"]}),`
`,(0,r.jsxs)(t.h2,{id:"can-i-test-the-native-features-of-react-native-apps",children:[(0,r.jsx)(t.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#can-i-test-the-native-features-of-react-native-apps",children:"#"}),"Can I test the native features of React Native apps?"]}),`
`,(0,r.jsx)(t.p,{children:"Short answer: no."}),`
`,(0,r.jsx)(t.p,{children:`React Native Testing Library does not provide an entire React Native runtime since that would require running on a physical device
or iOS simulator/Android emulator to provision the underlying OS and platform APIs.`}),`
`,(0,r.jsxs)(t.p,{children:[`Instead of using React Native renderer, it simulates only the JavaScript part of its runtime
using `,(0,r.jsx)(t.a,{href:"https://github.com/mdjastrzebski/test-renderer",rel:"noopener noreferrer",target:"_blank",children:"Test Renderer"}),` while providing queries
and event APIs (`,(0,r.jsx)(t.a,{href:"/docs/api/events/user-event.html",children:"User Event"}),", ",(0,r.jsx)(t.a,{href:"/docs/api/events/fire-event.html",children:"Fire Event"}),") that mimicking certain behaviors from the actual runtime."]}),`
`,(0,r.jsxs)(t.p,{children:["You can learn more about our testing environment ",(0,r.jsx)(t.a,{href:"/docs/advanced/testing-env.html",children:"here"}),"."]}),`
`,(0,r.jsx)(t.p,{children:"This approach has benefits and limitations:"}),`
`,(0,r.jsx)(t.p,{children:"Benefits:"}),`
`,(0,r.jsxs)(t.ul,{children:[`
`,(0,r.jsx)(t.li,{children:"Tests most of the logic of regular React Native apps"}),`
`,(0,r.jsx)(t.li,{children:"Runs tests on any OS supported by Jest or other test runners, e.g., on CI"}),`
`,(0,r.jsx)(t.li,{children:"Uses fewer resources than full runtime simulation"}),`
`,(0,r.jsx)(t.li,{children:"Works with Jest fake timers"}),`
`]}),`
`,(0,r.jsx)(t.p,{children:"Limitations:"}),`
`,(0,r.jsxs)(t.ul,{children:[`
`,(0,r.jsx)(t.li,{children:"Cannot test native features"}),`
`,(0,r.jsx)(t.li,{children:"May not perfectly simulate certain JavaScript features, but we're working on it"}),`
`]}),`
`,(0,r.jsxs)(t.p,{children:["The ",(0,r.jsx)(t.a,{href:"/docs/api/events/user-event.html",children:"User Event interactions"})," solve some simulation issues by handling events more realistically than the basic ",(0,r.jsx)(t.a,{href:"/docs/api/events/fire-event.html",children:"Fire Event API"}),"."]}),`
`,(0,r.jsxs)(t.h2,{id:"should-i-usemigrate-to-screen-queries",children:[(0,r.jsx)(t.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#should-i-usemigrate-to-screen-queries",children:"#"}),"Should I use/migrate to ",(0,r.jsx)(t.code,{children:"screen"})," queries?"]}),`
`,(0,r.jsxs)(t.p,{children:["There is no need to migrate existing test code to use ",(0,r.jsx)(t.code,{children:"screen"}),`-bases queries. You can still use
queries and other functions returned by `,(0,r.jsx)(t.code,{children:"render"}),". The ",(0,r.jsx)(t.code,{children:"screen"})," object captures the latest ",(0,r.jsx)(t.code,{children:"render"})," result."]}),`
`,(0,r.jsxs)(t.p,{children:["For new code, use ",(0,r.jsx)(t.code,{children:"screen"}),". ",(0,r.jsx)(t.a,{href:"https://kentcdodds.com/blog/common-mistakes-with-react-testing-library#not-using-screen",rel:"noopener noreferrer",target:"_blank",children:"This article"})," by Kent C. Dodds explains why."]}),`
`,(0,r.jsxs)(t.h2,{id:"should-i-usemigrate-to-user-event-interactions",children:[(0,r.jsx)(t.a,{className:"rp-header-anchor","aria-hidden":"true",tabIndex:"-1",href:"#should-i-usemigrate-to-user-event-interactions",children:"#"}),"Should I use/migrate to User Event interactions?"]}),`
`,(0,r.jsxs)(t.p,{children:["Migrate existing tests to use the ",(0,r.jsx)(t.a,{href:"/docs/api/events/user-event.html",children:"User Event interactions"}),", which handle events more realistically than the basic ",(0,r.jsx)(t.a,{href:"/docs/api/events/fire-event.html",children:"Fire Event API"}),". This provides more confidence in your code quality."]})]})}function a(){let e=arguments.length>0&&void 0!==arguments[0]?arguments[0]:{},{wrapper:t}={...i.R(),...e.components};return t?(0,r.jsx)(t,{...e,children:(0,r.jsx)(n,{...e})}):n(e)}a.__RSPRESS_PAGE_META={},a.__RSPRESS_PAGE_META["14.x%2Fdocs%2Fguides%2Ffaq.mdx"]={toc:[{id:"can-i-test-the-native-features-of-react-native-apps",text:"Can I test the native features of React Native apps?",depth:2},{id:"should-i-usemigrate-to-screen-queries",text:"Should I use/migrate to `screen` queries?",depth:2},{id:"should-i-usemigrate-to-user-event-interactions",text:"Should I use/migrate to User Event interactions?",depth:2}],title:"FAQ",headingTitle:"FAQ",frontmatter:{}},s.d(t,{},{default:a})}}]);